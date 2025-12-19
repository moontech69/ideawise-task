<?php

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;
use App\Service\ChunkedUploadService;
use App\Service\FileValidationService;
use Psr\Log\LoggerInterface;

#[Route('/api/upload', name: 'api_upload_')]
class UploadController extends AbstractController
{
    private ChunkedUploadService $uploadService;
    private FileValidationService $validationService;
    private LoggerInterface $logger;

    public function __construct(
        ChunkedUploadService $uploadService,
        FileValidationService $validationService,
        LoggerInterface $logger
    ) {
        $this->uploadService = $uploadService;
        $this->validationService = $validationService;
        $this->logger = $logger;
    }

    #[Route('/initiate', name: 'initiate', methods: ['POST'])]
    public function initiateUpload(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent(), true);
            
            if (!$data || !isset($data['filename'], $data['fileSize'], $data['fileType'])) {
                return new JsonResponse([
                    'error' => 'Missing required fields: filename, fileSize, fileType'
                ], Response::HTTP_BAD_REQUEST);
            }

            $validation = $this->validationService->validateFile(
                $data['filename'],
                $data['fileSize'],
                $data['fileType']
            );

            if (!$validation['valid']) {
                return new JsonResponse([
                    'error' => $validation['message']
                ], Response::HTTP_BAD_REQUEST);
            }

            $uploadSession = $this->uploadService->initiateUpload(
                $data['filename'],
                $data['fileSize'],
                $data['fileType'],
                $data['md5Hash'] ?? null
            );

            $this->logger->info('Upload initiated', [
                'uploadId' => $uploadSession['uploadId'],
                'filename' => $data['filename'],
                'fileSize' => $data['fileSize'],
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse($uploadSession);

        } catch (\Exception $e) {
            $this->logger->error('Upload initiation failed', [
                'error' => $e->getMessage(),
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse([
                'error' => 'Upload initiation failed'
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/chunk', name: 'chunk', methods: ['POST'])]
    public function uploadChunk(Request $request): JsonResponse
    {
        $uploadId = null;
        try {
            $uploadId = $request->request->get('uploadId');
            $chunkIndex = (int) $request->request->get('chunkIndex');
            $chunkFile = $request->files->get('chunk');

            $fileSize = null;
            $fileError = null;
            if ($chunkFile) {
                try {
                    $fileSize = $chunkFile->getSize();
                    $fileError = $chunkFile->getError();
                } catch (\Exception $e) {
                    $fileError = $e->getMessage();
                }
            }

            $this->logger->info('Chunk upload request received', [
                'uploadId' => $uploadId,
                'chunkIndex' => $chunkIndex,
                'hasFile' => $chunkFile !== null,
                'fileSize' => $fileSize,
                'fileError' => $fileError
            ]);

            if (!$uploadId || !$chunkFile) {
                $this->logger->warning('Missing uploadId or chunk file', [
                    'uploadId' => $uploadId,
                    'hasFile' => $chunkFile !== null
                ]);
                return new JsonResponse([
                    'error' => 'Missing uploadId or chunk file'
                ], Response::HTTP_BAD_REQUEST);
            }

            if ($chunkFile->getError() !== UPLOAD_ERR_OK) {
                $errorMessages = [
                    UPLOAD_ERR_INI_SIZE => 'File exceeds upload_max_filesize',
                    UPLOAD_ERR_FORM_SIZE => 'File exceeds MAX_FILE_SIZE',
                    UPLOAD_ERR_PARTIAL => 'File was only partially uploaded',
                    UPLOAD_ERR_NO_FILE => 'No file was uploaded',
                    UPLOAD_ERR_NO_TMP_DIR => 'Missing temporary folder',
                    UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk',
                    UPLOAD_ERR_EXTENSION => 'File upload stopped by extension',
                ];
                
                $errorMessage = $errorMessages[$chunkFile->getError()] ?? 'Unknown upload error';
                
                $this->logger->error('Chunk file upload error', [
                    'uploadId' => $uploadId,
                    'errorCode' => $chunkFile->getError(),
                    'errorMessage' => $errorMessage
                ]);
                
                return new JsonResponse([
                    'error' => $errorMessage
                ], Response::HTTP_BAD_REQUEST);
            }

            if ($chunkFile->getSize() > 1024 * 1024) {
                return new JsonResponse([
                    'error' => 'Chunk size exceeds 1MB limit'
                ], Response::HTTP_BAD_REQUEST);
            }

            $result = $this->uploadService->processChunk($uploadId, $chunkIndex, $chunkFile);

            $this->logger->info('Chunk processing result', [
                'uploadId' => $uploadId,
                'chunkIndex' => $chunkIndex,
                'result' => $result
            ]);

            if (!$result['success']) {
                $this->logger->warning('Chunk processing failed', [
                    'uploadId' => $uploadId,
                    'chunkIndex' => $chunkIndex,
                    'message' => $result['message'] ?? 'Unknown error'
                ]);
                return new JsonResponse([
                    'error' => $result['message'] ?? 'Chunk processing failed'
                ], Response::HTTP_BAD_REQUEST);
            }

            $this->logger->debug('Chunk uploaded', [
                'uploadId' => $uploadId,
                'chunkIndex' => $chunkIndex,
                'chunkSize' => $fileSize,
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse($result);

        } catch (\Throwable $e) {
            $errorDetails = [
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => $e->getTraceAsString(),
                'uploadId' => $uploadId ?? 'unknown',
                'ip' => $request->getClientIp()
            ];
            
            $this->logger->error('Chunk upload failed', $errorDetails);
            
            error_log('CHUNK UPLOAD ERROR: ' . json_encode($errorDetails));

            return new JsonResponse([
                'error' => 'Chunk upload failed: ' . $e->getMessage(),
                'debug' => [
                    'file' => $e->getFile(),
                    'line' => $e->getLine()
                ]
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/finalize', name: 'finalize', methods: ['POST'])]
    public function finalizeUpload(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent(), true);
            $uploadId = $data['uploadId'] ?? null;

            if (!$uploadId) {
                return new JsonResponse([
                    'error' => 'Missing uploadId'
                ], Response::HTTP_BAD_REQUEST);
            }

            $result = $this->uploadService->finalizeUpload($uploadId);

            if (!$result['success']) {
                return new JsonResponse([
                    'error' => $result['message']
                ], Response::HTTP_BAD_REQUEST);
            }

            $this->logger->info('Upload finalized', [
                'uploadId' => $uploadId,
                'filename' => $result['filename'],
                'finalPath' => $result['filePath'],
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse($result);

        } catch (\Exception $e) {
            $this->logger->error('Upload finalization failed', [
                'error' => $e->getMessage(),
                'uploadId' => $uploadId ?? 'unknown',
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse([
                'error' => 'Upload finalization failed'
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/status/{uploadId}', name: 'status', methods: ['GET'])]
    public function getUploadStatus(string $uploadId): JsonResponse
    {
        try {
            $status = $this->uploadService->getUploadStatus($uploadId);

            if (!$status) {
                return new JsonResponse([
                    'error' => 'Upload session not found'
                ], Response::HTTP_NOT_FOUND);
            }

            return new JsonResponse($status);

        } catch (\Exception $e) {
            $this->logger->error('Status check failed', [
                'error' => $e->getMessage(),
                'uploadId' => $uploadId
            ]);

            return new JsonResponse([
                'error' => 'Status check failed'
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/cancel/{uploadId}', name: 'cancel', methods: ['DELETE'])]
    public function cancelUpload(string $uploadId, Request $request): JsonResponse
    {
        try {
            $result = $this->uploadService->cancelUpload($uploadId);

            $this->logger->info('Upload cancelled', [
                'uploadId' => $uploadId,
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse($result);

        } catch (\Exception $e) {
            $this->logger->error('Upload cancellation failed', [
                'error' => $e->getMessage(),
                'uploadId' => $uploadId,
                'ip' => $request->getClientIp()
            ]);

            return new JsonResponse([
                'error' => 'Upload cancellation failed'
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }
}