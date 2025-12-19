<?php

namespace App\Service;

use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\Filesystem\Filesystem;
use Psr\Log\LoggerInterface;

class ChunkedUploadService
{
    private string $uploadDir;
    private string $chunksDir;
    private Filesystem $filesystem;
    private LoggerInterface $logger;
    private array $uploadSessions = [];

    public function __construct(string $projectDir, LoggerInterface $logger)
    {
        $this->uploadDir = $projectDir . '/public/uploads';
        $this->chunksDir = $projectDir . '/var/chunks';
        $this->filesystem = new Filesystem();
        $this->logger = $logger;

        $this->filesystem->mkdir([$this->uploadDir, $this->chunksDir]);
    }

    public function initiateUpload(string $filename, int $fileSize, string $fileType, ?string $md5Hash = null): array
    {
        $uploadId = $this->generateUploadId();
        $chunkSize = 1024 * 1024; // 1MB chunks
        $totalChunks = (int) ceil($fileSize / $chunkSize);

        if ($md5Hash && $this->isDuplicateFile($md5Hash)) {
            return [
                'uploadId' => $uploadId,
                'isDuplicate' => true,
                'existingFile' => $this->getExistingFilePath($md5Hash)
            ];
        }

        $uploadSession = [
            'uploadId' => $uploadId,
            'filename' => $filename,
            'fileSize' => $fileSize,
            'fileType' => $fileType,
            'md5Hash' => $md5Hash,
            'totalChunks' => $totalChunks,
            'chunkSize' => $chunkSize,
            'uploadedChunks' => [],
            'createdAt' => time(),
            'status' => 'initiated'
        ];

        $this->uploadSessions[$uploadId] = $uploadSession;
        $this->saveUploadSession($uploadId, $uploadSession);

        $chunkDir = $this->chunksDir . '/' . $uploadId;
        $this->filesystem->mkdir($chunkDir);

        return [
            'uploadId' => $uploadId,
            'totalChunks' => $totalChunks,
            'chunkSize' => $chunkSize,
            'isDuplicate' => false
        ];
    }

    public function processChunk(string $uploadId, int $chunkIndex, UploadedFile $chunkFile): array
    {
        $uploadSession = $this->getUploadSession($uploadId);
        if (!$uploadSession) {
            return ['success' => false, 'message' => 'Upload session not found'];
        }

        if ($uploadSession['status'] !== 'initiated' && $uploadSession['status'] !== 'uploading') {
            return ['success' => false, 'message' => 'Upload session is not active'];
        }

        if ($chunkIndex < 0 || $chunkIndex >= $uploadSession['totalChunks']) {
            return ['success' => false, 'message' => 'Invalid chunk index'];
        }

        if (in_array($chunkIndex, $uploadSession['uploadedChunks'])) {
            return [
                'success' => true,
                'message' => 'Chunk already uploaded',
                'progress' => $this->calculateProgress($uploadSession)
            ];
        }

        $chunkDir = $this->chunksDir . '/' . $uploadId;
        $chunkPath = $chunkDir . '/chunk_' . $chunkIndex;

        try {
            if (!$this->filesystem->exists($chunkDir)) {
                $this->logger->error('Chunk directory does not exist', [
                    'uploadId' => $uploadId,
                    'chunkDir' => $chunkDir
                ]);
                return ['success' => false, 'message' => 'Chunk directory not found'];
            }

            if ($this->filesystem->exists($chunkPath)) {
                $this->filesystem->remove($chunkPath);
            }

            $movedFile = $chunkFile->move($chunkDir, 'chunk_' . $chunkIndex);
            
            if (!$movedFile || !file_exists($movedFile->getPathname())) {
                $this->logger->error('Chunk file not found after move', [
                    'uploadId' => $uploadId,
                    'chunkIndex' => $chunkIndex
                ]);
                return ['success' => false, 'message' => 'Failed to save chunk'];
            }
            
            $uploadSession['uploadedChunks'][] = $chunkIndex;
            $uploadSession['status'] = 'uploading';
            $this->uploadSessions[$uploadId] = $uploadSession;
            $this->saveUploadSession($uploadId, $uploadSession);

            $progress = $this->calculateProgress($uploadSession);

            return [
                'success' => true,
                'chunkIndex' => $chunkIndex,
                'progress' => $progress,
                'isComplete' => count($uploadSession['uploadedChunks']) === $uploadSession['totalChunks']
            ];

        } catch (\Exception $e) {
            $this->logger->error('Chunk processing failed', [
                'uploadId' => $uploadId,
                'chunkIndex' => $chunkIndex,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);

            return ['success' => false, 'message' => 'Failed to save chunk: ' . $e->getMessage()];
        }
    }

    public function finalizeUpload(string $uploadId): array
    {
        $uploadSession = $this->getUploadSession($uploadId);
        if (!$uploadSession) {
            return ['success' => false, 'message' => 'Upload session not found'];
        }

        if (count($uploadSession['uploadedChunks']) !== $uploadSession['totalChunks']) {
            return ['success' => false, 'message' => 'Not all chunks uploaded'];
        }

        try {
            $finalPath = $this->reassembleFile($uploadSession);
            
            if (!$this->validateFinalFile($finalPath, $uploadSession)) {
                $this->filesystem->remove($finalPath);
                return ['success' => false, 'message' => 'File validation failed'];
            }

            $uploadSession['status'] = 'completed';
            $uploadSession['finalPath'] = $finalPath;
            $uploadSession['completedAt'] = time();
            $this->uploadSessions[$uploadId] = $uploadSession;
            $this->saveUploadSession($uploadId, $uploadSession);

            $this->cleanupChunks($uploadId);

            if ($uploadSession['md5Hash']) {
                $this->storeFileHash($uploadSession['md5Hash'], $finalPath);
            }

            return [
                'success' => true,
                'filename' => $uploadSession['filename'],
                'filePath' => $finalPath,
                'fileSize' => $uploadSession['fileSize'],
                'uploadId' => $uploadId
            ];

        } catch (\Exception $e) {
            $this->logger->error('File finalization failed', [
                'uploadId' => $uploadId,
                'error' => $e->getMessage()
            ]);

            return ['success' => false, 'message' => 'File assembly failed'];
        }
    }

    public function getUploadStatus(string $uploadId): ?array
    {
        $uploadSession = $this->getUploadSession($uploadId);
        if (!$uploadSession) {
            return null;
        }

        return [
            'uploadId' => $uploadId,
            'status' => $uploadSession['status'],
            'progress' => $this->calculateProgress($uploadSession),
            'uploadedChunks' => count($uploadSession['uploadedChunks']),
            'totalChunks' => $uploadSession['totalChunks'],
            'filename' => $uploadSession['filename'],
            'fileSize' => $uploadSession['fileSize']
        ];
    }

    public function cancelUpload(string $uploadId): array
    {
        $uploadSession = $this->getUploadSession($uploadId);
        if (!$uploadSession) {
            return ['success' => false, 'message' => 'Upload session not found'];
        }

        $this->cleanupChunks($uploadId);

        unset($this->uploadSessions[$uploadId]);
        $this->removeUploadSession($uploadId);

        return ['success' => true, 'message' => 'Upload cancelled'];
    }

    public function cleanupExpiredSessions(): void
    {
        $expiredTime = time() - (30 * 60); // 30 minutes

        foreach ($this->uploadSessions as $uploadId => $session) {
            if ($session['createdAt'] < $expiredTime && $session['status'] !== 'completed') {
                $this->cancelUpload($uploadId);
                $this->logger->info('Expired upload session cleaned up', ['uploadId' => $uploadId]);
            }
        }
    }

    private function generateUploadId(): string
    {
        return uniqid('upload_', true);
    }

    private function calculateProgress(array $uploadSession): float
    {
        if ($uploadSession['totalChunks'] === 0) {
            return 0.0;
        }

        return (count($uploadSession['uploadedChunks']) / $uploadSession['totalChunks']) * 100;
    }

    private function reassembleFile(array $uploadSession): string
    {
        $chunkDir = $this->chunksDir . '/' . $uploadSession['uploadId'];
        $dateDir = date('Y/m/d');
        $finalDir = $this->uploadDir . '/' . $dateDir;
        
        $this->filesystem->mkdir($finalDir);
        
        $filename = $this->sanitizeFilename($uploadSession['filename']);
        $finalPath = $finalDir . '/' . $filename;

        $counter = 1;
        $originalPath = $finalPath;
        while ($this->filesystem->exists($finalPath)) {
            $pathInfo = pathinfo($originalPath);
            $finalPath = $pathInfo['dirname'] . '/' . $pathInfo['filename'] . '_' . $counter . '.' . $pathInfo['extension'];
            $counter++;
        }

        $outputHandle = fopen($finalPath, 'wb');
        if (!$outputHandle) {
            throw new \Exception('Cannot create output file');
        }

        try {
            for ($i = 0; $i < $uploadSession['totalChunks']; $i++) {
                $chunkPath = $chunkDir . '/chunk_' . $i;
                if (!$this->filesystem->exists($chunkPath)) {
                    throw new \Exception('Missing chunk: ' . $i);
                }

                $chunkHandle = fopen($chunkPath, 'rb');
                if (!$chunkHandle) {
                    throw new \Exception('Cannot read chunk: ' . $i);
                }

                while (!feof($chunkHandle)) {
                    $data = fread($chunkHandle, 8192);
                    fwrite($outputHandle, $data);
                }

                fclose($chunkHandle);
            }
        } finally {
            fclose($outputHandle);
        }

        return $finalPath;
    }

    private function validateFinalFile(string $filePath, array $uploadSession): bool
    {
        $actualSize = filesize($filePath);
        if ($actualSize !== $uploadSession['fileSize']) {
            $this->logger->warning('File size mismatch', [
                'expected' => $uploadSession['fileSize'],
                'actual' => $actualSize,
                'uploadId' => $uploadSession['uploadId']
            ]);
            return false;
        }

        if ($uploadSession['md5Hash']) {
            $actualHash = md5_file($filePath);
            if ($actualHash !== $uploadSession['md5Hash']) {
                $this->logger->warning('MD5 hash mismatch', [
                    'expected' => $uploadSession['md5Hash'],
                    'actual' => $actualHash,
                    'uploadId' => $uploadSession['uploadId']
                ]);
                return false;
            }
        }

        return true;
    }

    private function cleanupChunks(string $uploadId): void
    {
        $chunkDir = $this->chunksDir . '/' . $uploadId;
        if ($this->filesystem->exists($chunkDir)) {
            $this->filesystem->remove($chunkDir);
        }
    }

    private function sanitizeFilename(string $filename): string
    {
        $filename = preg_replace('/[^a-zA-Z0-9._-]/', '_', $filename);
        return $filename;
    }

    private function getUploadSession(string $uploadId): ?array
    {
        if (isset($this->uploadSessions[$uploadId])) {
            return $this->uploadSessions[$uploadId];
        }

        return $this->loadUploadSession($uploadId);
    }

    private function saveUploadSession(string $uploadId, array $session): void
    {
        $sessionFile = $this->chunksDir . '/' . $uploadId . '.session';
        file_put_contents($sessionFile, json_encode($session));
    }

    private function loadUploadSession(string $uploadId): ?array
    {
        $sessionFile = $this->chunksDir . '/' . $uploadId . '.session';
        if (!$this->filesystem->exists($sessionFile)) {
            return null;
        }

        $data = file_get_contents($sessionFile);
        $session = json_decode($data, true);
        
        if ($session) {
            $this->uploadSessions[$uploadId] = $session;
        }

        return $session;
    }

    private function removeUploadSession(string $uploadId): void
    {
        $sessionFile = $this->chunksDir . '/' . $uploadId . '.session';
        if ($this->filesystem->exists($sessionFile)) {
            $this->filesystem->remove($sessionFile);
        }
    }

    private function isDuplicateFile(string $md5Hash): bool
    {
        $hashFile = $this->uploadDir . '/.hashes/' . $md5Hash;
        return $this->filesystem->exists($hashFile);
    }

    private function getExistingFilePath(string $md5Hash): ?string
    {
        $hashFile = $this->uploadDir . '/.hashes/' . $md5Hash;
        if ($this->filesystem->exists($hashFile)) {
            return file_get_contents($hashFile);
        }
        return null;
    }

    private function storeFileHash(string $md5Hash, string $filePath): void
    {
        $hashDir = $this->uploadDir . '/.hashes';
        $this->filesystem->mkdir($hashDir);
        
        $hashFile = $hashDir . '/' . $md5Hash;
        file_put_contents($hashFile, $filePath);
    }
}