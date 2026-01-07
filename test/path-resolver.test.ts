import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, writeFile, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir, homedir } from 'os';
import { randomBytes } from 'crypto';
import { findNearestAgentsFile, getGlobalAgentsPath, getProjectAgentsPath, fileExists } from '../src/lib/path-resolver.js';

describe('path-resolver', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `remember-mcp-test-${Date.now()}-${randomBytes(4).toString('hex')}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  describe('fileExists', () => {
    it('returns true for existing file', async () => {
      const filePath = join(testDir, 'test.md');
      await writeFile(filePath, 'test');
      expect(await fileExists(filePath)).toBe(true);
    });

    it('returns false for non-existing file', async () => {
      expect(await fileExists(join(testDir, 'nonexistent.md'))).toBe(false);
    });
  });

  describe('getGlobalAgentsPath', () => {
    it('returns ~/.cursor/AGENTS.md', () => {
      expect(getGlobalAgentsPath()).toBe(join(homedir(), '.cursor', 'AGENTS.md'));
    });
  });

  describe('getProjectAgentsPath', () => {
    it('returns AGENTS.md in project directory', () => {
      expect(getProjectAgentsPath('/my/project')).toBe('/my/project/AGENTS.md');
    });
  });

  describe('findNearestAgentsFile', () => {
    it('finds AGENTS.md in current directory', async () => {
      const agentsPath = join(testDir, 'AGENTS.md');
      await writeFile(agentsPath, '# AGENTS');

      const result = await findNearestAgentsFile(testDir, testDir);
      expect(result).toBe(agentsPath);
    });

    it('finds AGENTS.md in parent directory', async () => {
      const subDir = join(testDir, 'src', 'components');
      await mkdir(subDir, { recursive: true });

      const agentsPath = join(testDir, 'AGENTS.md');
      await writeFile(agentsPath, '# AGENTS');

      const result = await findNearestAgentsFile(subDir, testDir);
      expect(result).toBe(agentsPath);
    });

    it('finds nearest AGENTS.md when multiple exist', async () => {
      const subDir = join(testDir, 'packages', 'core');
      await mkdir(subDir, { recursive: true });

      await writeFile(join(testDir, 'AGENTS.md'), '# Root');
      const nestedAgents = join(testDir, 'packages', 'AGENTS.md');
      await writeFile(nestedAgents, '# Packages');

      const result = await findNearestAgentsFile(subDir, testDir);
      expect(result).toBe(nestedAgents);
    });

    it('returns null when no AGENTS.md exists', async () => {
      const result = await findNearestAgentsFile(testDir, testDir);
      expect(result).toBeNull();
    });

    it('stops at root directory', async () => {
      const subDir = join(testDir, 'deep', 'nested', 'path');
      await mkdir(subDir, { recursive: true });

      const result = await findNearestAgentsFile(subDir, testDir);
      expect(result).toBeNull();
    });
  });
});
