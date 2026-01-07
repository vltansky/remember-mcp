import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, rm, readFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomBytes } from 'crypto';
import { appendMemory, readAgentsFile } from '../src/lib/agents-file.js';

describe('agents-file', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `remember-mcp-test-${Date.now()}-${randomBytes(4).toString('hex')}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe('readAgentsFile', () => {
    it('returns empty string for non-existing file', async () => {
      const result = await readAgentsFile(join(testDir, 'AGENTS.md'));
      expect(result).toBe('');
    });
  });

  describe('appendMemory', () => {
    it('creates new file with header and memory', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, { memory: 'Test memory' });

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('# AGENTS.md');
      expect(content).toContain('## Memories');
      expect(content).toContain('- Test memory');
    });

    it('adds tag to memory entry', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, { memory: 'Tagged memory', tag: 'user-preference' });

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('- [user-preference] Tagged memory');
    });

    it('adds context as sub-bullet', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, {
        memory: 'Memory with context',
        context: 'This is why',
      });

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('- Memory with context');
      expect(content).toContain('  - Context: This is why');
    });

    it('adds tag and context together', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, {
        memory: 'Full memory',
        tag: 'workflow',
        context: 'Explained here',
      });

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('- [workflow] Full memory');
      expect(content).toContain('  - Context: Explained here');
    });

    it('appends to existing file in default section', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, { memory: 'First memory' });
      await appendMemory(filePath, { memory: 'Second memory' });

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('- First memory');
      expect(content).toContain('- Second memory');
    });

    it('creates custom section if specified', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, { memory: 'Custom section memory' }, '## Custom Rules');

      const content = await readFile(filePath, 'utf-8');
      expect(content).toContain('## Custom Rules');
      expect(content).toContain('- Custom section memory');
    });

    it('appends to existing custom section', async () => {
      const filePath = join(testDir, 'AGENTS.md');

      await appendMemory(filePath, { memory: 'First rule' }, '## Rules');
      await appendMemory(filePath, { memory: 'Second rule' }, '## Rules');

      const content = await readFile(filePath, 'utf-8');
      const rulesCount = (content.match(/## Rules/g) || []).length;
      expect(rulesCount).toBe(1);
      expect(content).toContain('- First rule');
      expect(content).toContain('- Second rule');
    });
  });
});
