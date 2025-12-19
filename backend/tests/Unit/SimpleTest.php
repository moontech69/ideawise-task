<?php

namespace App\Tests\Unit;

use PHPUnit\Framework\TestCase;

class SimpleTest extends TestCase
{
    public function testSimpleAssertion(): void
    {
        $this->assertTrue(true);
        $this->assertEquals(2, 1 + 1);
    }

    public function testStringOperations(): void
    {
        $string = 'Hello World';
        $this->assertStringContainsString('World', $string);
        $this->assertEquals(11, strlen($string));
    }

    public function testArrayOperations(): void
    {
        $array = [1, 2, 3, 4, 5];
        $this->assertCount(5, $array);
        $this->assertContains(3, $array);
        $this->assertEquals([1, 2, 3, 4, 5], $array);
    }
}