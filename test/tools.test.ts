import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, rm, readFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomBytes } from 'crypto';
import { writeMemory } from '../src/tools/write-memory.js';
import { readMemory } from '../src/tools/read-memory.js';

describe('write-memory tool', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `remember-mcp-test-${Date.now()}-${randomBytes(4).toString('hex')}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it('creates AGENTS.md and adds memory', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    const result = await writeMemory({
      memory: 'Test memory',
      filePath,
    });

    expect(result.success).toBe(true);
    expect(result.filePath).toBe(filePath);

    const content = await readFile(filePath, 'utf-8');
    expect(content).toContain('- Test memory');
  });

  it('adds memory with tag', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    await writeMemory({
      memory: 'Tagged memory',
      filePath,
      tag: 'preference',
    });

    const content = await readFile(filePath, 'utf-8');
    expect(content).toContain('- [preference] Tagged memory');
  });

  it('adds memory with context', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    await writeMemory({
      memory: 'Memory with context',
      filePath,
      context: 'This came from a discussion about testing',
    });

    const content = await readFile(filePath, 'utf-8');
    expect(content).toContain('- Memory with context');
    expect(content).toContain('  - Context: This came from a discussion about testing');
  });

  it('adds memory to custom section', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    await writeMemory({
      memory: 'Rule memory',
      filePath,
      section: '## Rules',
    });

    const content = await readFile(filePath, 'utf-8');
    expect(content).toContain('## Rules');
    expect(content).toContain('- Rule memory');
  });

  it('appends to existing file', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    await writeMemory({ memory: 'First', filePath });
    await writeMemory({ memory: 'Second', filePath });

    const content = await readFile(filePath, 'utf-8');
    expect(content).toContain('- First');
    expect(content).toContain('- Second');
  });

  it('overwrites file when overwrite=true', async () => {
    const filePath = join(testDir, 'AGENTS.md');

    await writeMemory({ memory: 'First', filePath });
    await writeMemory({ memory: '# New Content\n\nReplaced everything', filePath, overwrite: true });

    const content = await readFile(filePath, 'utf-8');
    expect(content).toBe('# New Content\n\nReplaced everything');
    expect(content).not.toContain('- First');
  });
});

describe('read-memory tool', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `remember-mcp-test-${Date.now()}-${randomBytes(4).toString('hex')}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it('returns empty string for non-existent file', async () => {
    const filePath = join(testDir, 'AGENTS.md');
    const result = await readMemory({ filePath });
    expect(result.content).toBe('');
  });

  it('reads entire file', async () => {
    const filePath = join(testDir, 'AGENTS.md');
    await writeMemory({ memory: 'Test memory', filePath });

    const result = await readMemory({ filePath });
    expect(result.content).toContain('# AGENTS.md');
    expect(result.content).toContain('- Test memory');
  });

  it('reads specific section', async () => {
    const filePath = join(testDir, 'AGENTS.md');
    await writeMemory({ memory: 'Default memory', filePath });
    await writeMemory({ memory: 'Rule memory', filePath, section: '## Rules' });

    const result = await readMemory({ filePath, section: '## Rules' });
    expect(result.content).toContain('## Rules');
    expect(result.content).toContain('- Rule memory');
    expect(result.content).not.toContain('- Default memory');
  });
});
