<?php

namespace App\Tests\Functional;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\Filesystem\Filesystem;

class UploadControllerTest extends WebTestCase
{
    private $client;
    private Filesystem $filesystem;
    private string $tempDir;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->filesystem = new Filesystem();
        $this->tempDir = sys_get_temp_dir() . '/test_uploads_' . uniqid();
        $this->filesystem->mkdir($this->tempDir);
    }

    protected function tearDown(): void
    {
        if ($this->filesystem->exists($this->tempDir)) {
            $this->filesystem->remove($this->tempDir);
        }
    }

    public function testInitiateUploadSuccess(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.jpg',
            'fileSize' => 1048576, // 1MB
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $this->assertResponseIsSuccessful();
        
        $response = json_decode($client->getResponse()->getContent(), true);
        
        $this->assertArrayHasKey('uploadId', $response);
        $this->assertArrayHasKey('chunkSize', $response);
        $this->assertArrayHasKey('totalChunks', $response);
        $this->assertEquals(1048576, $response['chunkSize']);
        $this->assertEquals(1, $response['totalChunks']);
    }

    public function testInitiateUploadInvalidData(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => '', // Invalid empty filename
            'fileSize' => 1048576,
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $this->assertResponseStatusCodeSame(400);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);
    }

    public function testInitiateUploadFileTooLarge(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'large_file.jpg',
            'fileSize' => 104857600 + 1, // 100MB + 1 byte
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $this->assertResponseStatusCodeSame(400);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);
        $this->assertStringContainsString('size exceeds', $response['error']);
    }

    public function testInitiateUploadInvalidMimeType(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.exe',
            'fileSize' => 1048576,
            'mimeType' => 'application/x-executable',
            'md5Hash' => 'abc123def456789'
        ]));

        $this->assertResponseStatusCodeSame(400);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);
        $this->assertStringContainsString('not allowed', $response['error']);
    }

    public function testUploadChunkSuccess(): void
    {
        // First initiate upload
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.jpg',
            'fileSize' => 1048576,
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $initiateResponse = json_decode($client->getResponse()->getContent(), true);
        $uploadId = $initiateResponse['uploadId'];

        // Create a temporary file for upload
        $tempFile = tempnam(sys_get_temp_dir(), 'test_chunk');
        file_put_contents($tempFile, str_repeat('a', 1024)); // 1KB of data

        $uploadedFile = new UploadedFile(
            $tempFile,
            'chunk_0',
            'application/octet-stream',
            null,
            true
        );

        $client = static::createClient();
        $client->request('POST', '/api/upload/chunk', [
            'uploadId' => $uploadId,
            'chunkIndex' => '0'
        ], [
            'chunk' => $uploadedFile
        ]);

        $this->assertResponseIsSuccessful();
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertTrue($response['success']);
        $this->assertEquals(0, $response['chunkIndex']);

        // Cleanup
        if (file_exists($tempFile)) {
            unlink($tempFile);
        }
    }

    public function testUploadChunkInvalidUploadId(): void
    {
        $tempFile = tempnam(sys_get_temp_dir(), 'test_chunk');
        file_put_contents($tempFile, str_repeat('a', 1024));

        $uploadedFile = new UploadedFile(
            $tempFile,
            'chunk_0',
            'application/octet-stream',
            null,
            true
        );

        $client = static::createClient();
        $client->request('POST', '/api/upload/chunk', [
            'uploadId' => 'invalid-upload-id',
            'chunkIndex' => '0'
        ], [
            'chunk' => $uploadedFile
        ]);

        $this->assertResponseStatusCodeSame(400);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);

        if (file_exists($tempFile)) {
            unlink($tempFile);
        }
    }

    public function testGetUploadStatusSuccess(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.jpg',
            'fileSize' => 1048576,
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $initiateResponse = json_decode($client->getResponse()->getContent(), true);
        $uploadId = $initiateResponse['uploadId'];

        $client = static::createClient();
        $client->request('GET', '/api/upload/status/' . $uploadId);

        $this->assertResponseIsSuccessful();
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals($uploadId, $response['uploadId']);
        $this->assertArrayHasKey('status', $response);
        $this->assertArrayHasKey('uploadedChunks', $response);
        $this->assertArrayHasKey('totalChunks', $response);
    }

    public function testGetUploadStatusInvalidId(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/upload/status/invalid-upload-id');

        $this->assertResponseStatusCodeSame(404);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);
    }

    public function testCancelUploadSuccess(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.jpg',
            'fileSize' => 1048576,
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $initiateResponse = json_decode($client->getResponse()->getContent(), true);
        $uploadId = $initiateResponse['uploadId'];

        $client = static::createClient();
        $client->request('DELETE', '/api/upload/cancel/' . $uploadId);

        $this->assertResponseIsSuccessful();
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertTrue($response['success']);
        $this->assertStringContainsString('cancelled', $response['message']);
    }

    public function testCancelUploadInvalidId(): void
    {
        $client = static::createClient();
        $client->request('DELETE', '/api/upload/cancel/invalid-upload-id');

        $this->assertResponseStatusCodeSame(404);
        
        $response = json_decode($client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('error', $response);
    }

    public function testCompleteUploadFlow(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'filename' => 'test.jpg',
            'fileSize' => 2048, // 2KB - will be 1 chunk
            'mimeType' => 'image/jpeg',
            'md5Hash' => 'abc123def456789'
        ]));

        $this->assertResponseIsSuccessful();
        $initiateResponse = json_decode($client->getResponse()->getContent(), true);
        $uploadId = $initiateResponse['uploadId'];

        $tempFile = tempnam(sys_get_temp_dir(), 'test_chunk');
        file_put_contents($tempFile, str_repeat('a', 2048));

        $uploadedFile = new UploadedFile(
            $tempFile,
            'chunk_0',
            'application/octet-stream',
            null,
            true
        );

        $client = static::createClient();
        $client->request('POST', '/api/upload/chunk', [
            'uploadId' => $uploadId,
            'chunkIndex' => '0'
        ], [
            'chunk' => $uploadedFile
        ]);

        $this->assertResponseIsSuccessful();

        $client = static::createClient();
        $client->request('GET', '/api/upload/status/' . $uploadId);
        $this->assertResponseIsSuccessful();
        
        $statusResponse = json_decode($client->getResponse()->getContent(), true);
        $this->assertEquals([0], $statusResponse['uploadedChunks']);

        $client = static::createClient();
        $client->request('POST', '/api/upload/finalize', [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], json_encode([
            'uploadId' => $uploadId
        ]));

        $this->assertResponseIsSuccessful();
        
        $finalizeResponse = json_decode($client->getResponse()->getContent(), true);
        $this->assertTrue($finalizeResponse['success']);
        $this->assertEquals('test.jpg', $finalizeResponse['filename']);
        $this->assertArrayHasKey('filePath', $finalizeResponse);

        if (file_exists($tempFile)) {
            unlink($tempFile);
        }
    }

    public function testCorsHeaders(): void
    {
        $client = static::createClient();
        $client->request('OPTIONS', '/api/upload/initiate', [], [], [
            'HTTP_ORIGIN' => 'http://localhost:3000',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'Content-Type',
        ]);

        $response = $client->getResponse();
        $this->assertEquals(200, $response->getStatusCode());
        $this->assertEquals('*', $response->headers->get('Access-Control-Allow-Origin'));
        $this->assertStringContainsString('POST', $response->headers->get('Access-Control-Allow-Methods'));
    }

    public function testRateLimiting(): void
    {
        
        for ($i = 0; $i < 5; $i++) {
            $client = static::createClient();
        $client->request('POST', '/api/upload/initiate', [], [], [
                'CONTENT_TYPE' => 'application/json',
            ], json_encode([
                'filename' => "test_{$i}.jpg",
                'fileSize' => 1048576,
                'mimeType' => 'image/jpeg',
                'md5Hash' => "abc123def456789_{$i}"
            ]));

            $this->assertResponseIsSuccessful();
        }
    }
}