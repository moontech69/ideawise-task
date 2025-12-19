<?php

namespace App\Service;

use Psr\Log\LoggerInterface;

class FileValidationService
{
    private const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
    private const ALLOWED_MIME_TYPES = [
        // Images
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/gif',
        'image/webp',
        'image/bmp',
        'image/tiff',
        // Videos
        'video/mp4',
        'video/mpeg',
        'video/quicktime',
        'video/x-msvideo', // AVI
        'video/x-ms-wmv',
        'video/webm',
        'video/3gpp',
        'video/x-flv'
    ];

    private const MAGIC_NUMBERS = [
        // Images
        'image/jpeg' => [
            'FFD8FF',
        ],
        'image/png' => [
            '89504E47',
        ],
        'image/gif' => [
            '474946383761', // GIF87a
            '474946383961', // GIF89a
        ],
        'image/webp' => [
            '52494646', // RIFF (first 4 bytes, followed by file size, then WEBP)
        ],
        'image/bmp' => [
            '424D',
        ],
        'image/tiff' => [
            '49492A00', // Little endian
            '4D4D002A', // Big endian
        ],
        // Videos
        'video/mp4' => [
            '00000018667479706D703432', // ftyp mp42
            '00000020667479706D703432', // ftyp mp42
            '0000001C667479704D534E56', // ftyp MSNV
        ],
        'video/mpeg' => [
            '000001BA', // MPEG-1/2
            '000001B3', // MPEG-1/2
        ],
        'video/quicktime' => [
            '00000014667479707174', // ftyp qt
        ],
        'video/x-msvideo' => [
            '52494646', // RIFF (AVI)
        ],
        'video/webm' => [
            '1A45DFA3', // EBML
        ]
    ];

    private LoggerInterface $logger;

    public function __construct(LoggerInterface $logger)
    {
        $this->logger = $logger;
    }

    public function validateFile(string $filename, int $fileSize, string $mimeType): array
    {
        if ($fileSize <= 0) {
            return [
                'valid' => false,
                'message' => 'Invalid file size'
            ];
        }

        if ($fileSize > self::MAX_FILE_SIZE) {
            return [
                'valid' => false,
                'message' => 'File size exceeds maximum limit of ' . $this->formatBytes(self::MAX_FILE_SIZE)
            ];
        }

        if (!in_array($mimeType, self::ALLOWED_MIME_TYPES)) {
            return [
                'valid' => false,
                'message' => 'File type not allowed. Only images and videos are supported.'
            ];
        }

        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        if (!$this->isValidExtension($extension, $mimeType)) {
            return [
                'valid' => false,
                'message' => 'File extension does not match MIME type'
            ];
        }

        return [
            'valid' => true,
            'message' => 'File validation passed'
        ];
    }

    public function validateFileContent(string $filePath, string $expectedMimeType): array
    {
        if (!file_exists($filePath)) {
            return [
                'valid' => false,
                'message' => 'File not found'
            ];
        }

        $handle = fopen($filePath, 'rb');
        if (!$handle) {
            return [
                'valid' => false,
                'message' => 'Cannot read file'
            ];
        }

        $header = fread($handle, 32);
        fclose($handle);

        $headerHex = strtoupper(bin2hex($header));

        if (isset(self::MAGIC_NUMBERS[$expectedMimeType])) {
            $validMagicNumbers = self::MAGIC_NUMBERS[$expectedMimeType];
            $isValid = false;

            foreach ($validMagicNumbers as $magicNumber) {
                if (strpos($headerHex, $magicNumber) === 0) {
                    $isValid = true;
                    break;
                }
                
                if ($expectedMimeType === 'video/x-msvideo' && strpos($headerHex, '52494646') === 0) {
                    if (strpos($headerHex, '415649') === 16) { // "AVI" at position 8
                        $isValid = true;
                        break;
                    }
                }
                
                if ($expectedMimeType === 'image/webp' && strpos($headerHex, '52494646') === 0) {
                    if (strpos($headerHex, '57454250') === 16) { // "WEBP" at position 8
                        $isValid = true;
                        break;
                    }
                }
            }

            if (!$isValid) {
                $this->logger->warning('Magic number validation failed', [
                    'expectedMimeType' => $expectedMimeType,
                    'headerHex' => substr($headerHex, 0, 32),
                    'filePath' => $filePath
                ]);

                return [
                    'valid' => false,
                    'message' => 'File content does not match expected type (magic number validation failed)'
                ];
            }
        }

        $detectedMimeType = $this->detectMimeType($filePath);
        if ($detectedMimeType && $detectedMimeType !== $expectedMimeType) {
            if (!$this->areMimeTypesCompatible($expectedMimeType, $detectedMimeType)) {
                $this->logger->warning('MIME type mismatch', [
                    'expected' => $expectedMimeType,
                    'detected' => $detectedMimeType,
                    'filePath' => $filePath
                ]);

                return [
                    'valid' => false,
                    'message' => 'File content does not match declared type'
                ];
            }
        }

        return [
            'valid' => true,
            'message' => 'File content validation passed'
        ];
    }

    public function scanForMaliciousContent(string $filePath): array
    {
        $suspiciousPatterns = [
            '/<\?php/i',
            '/<script/i',
            '/javascript:/i',
            '/vbscript:/i',
            '/onload=/i',
            '/onerror=/i',
            '/eval\(/i',
            '/exec\(/i',
            '/system\(/i',
            '/shell_exec\(/i',
        ];

        $handle = fopen($filePath, 'r');
        if (!$handle) {
            return [
                'safe' => false,
                'message' => 'Cannot read file for security scan'
            ];
        }

        $chunkSize = 8192;
        while (!feof($handle)) {
            $chunk = fread($handle, $chunkSize);
            
            foreach ($suspiciousPatterns as $pattern) {
                if (preg_match($pattern, $chunk)) {
                    fclose($handle);
                    
                    $this->logger->warning('Malicious content detected', [
                        'pattern' => $pattern,
                        'filePath' => $filePath
                    ]);

                    return [
                        'safe' => false,
                        'message' => 'Potentially malicious content detected'
                    ];
                }
            }
        }

        fclose($handle);

        return [
            'safe' => true,
            'message' => 'No malicious content detected'
        ];
    }

    private function isValidExtension(string $extension, string $mimeType): bool
    {
        $validExtensions = [
            'image/jpeg' => ['jpg', 'jpeg'],
            'image/png' => ['png'],
            'image/gif' => ['gif'],
            'image/webp' => ['webp'],
            'image/bmp' => ['bmp'],
            'image/tiff' => ['tiff', 'tif'],
            'video/mp4' => ['mp4', 'm4v'],
            'video/mpeg' => ['mpeg', 'mpg'],
            'video/quicktime' => ['mov', 'qt'],
            'video/x-msvideo' => ['avi'],
            'video/x-ms-wmv' => ['wmv'],
            'video/webm' => ['webm'],
            'video/3gpp' => ['3gp'],
            'video/x-flv' => ['flv']
        ];

        if (!isset($validExtensions[$mimeType])) {
            return false;
        }

        return in_array($extension, $validExtensions[$mimeType]);
    }

    private function detectMimeType(string $filePath): ?string
    {
        if (function_exists('finfo_file')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mimeType = finfo_file($finfo, $filePath);
            finfo_close($finfo);
            return $mimeType ?: null;
        }

        if (function_exists('mime_content_type')) {
            return mime_content_type($filePath) ?: null;
        }

        return null;
    }

    private function areMimeTypesCompatible(string $expected, string $detected): bool
    {
        $compatibleTypes = [
            'image/jpeg' => ['image/jpg'],
            'image/jpg' => ['image/jpeg'],
            'video/quicktime' => ['video/mp4'], // Sometimes MOV files are detected as MP4
            'video/mp4' => ['video/quicktime'],
        ];

        if (isset($compatibleTypes[$expected])) {
            return in_array($detected, $compatibleTypes[$expected]);
        }

        return false;
    }

    private function formatBytes(int $bytes): string
    {
        $units = ['B', 'KB', 'MB', 'GB'];
        $bytes = max($bytes, 0);
        $pow = floor(($bytes ? log($bytes) : 0) / log(1024));
        $pow = min($pow, count($units) - 1);

        $bytes /= (1 << (10 * $pow));

        return round($bytes, 2) . ' ' . $units[$pow];
    }
}