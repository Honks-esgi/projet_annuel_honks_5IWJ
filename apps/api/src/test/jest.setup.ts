import 'reflect-metadata';
// preload esm before cjs
import '@nestjs/common';
import '@nestjs/core';
import { jest } from '@jest/globals';

Object.assign(globalThis, { jest });
