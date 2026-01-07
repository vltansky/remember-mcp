import { stat } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { homedir } from 'os';

const AGENTS_FILENAME = 'AGENTS.md';

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function findNearestAgentsFile(
  startDir: string,
  rootDir: string
): Promise<string | null> {
  const normalizedStart = resolve(startDir);
  const normalizedRoot = resolve(rootDir);

  let currentDir = normalizedStart;

  while (true) {
    const agentsPath = join(currentDir, AGENTS_FILENAME);

    if (await fileExists(agentsPath)) {
      return agentsPath;
    }

    if (currentDir === normalizedRoot || currentDir === dirname(currentDir)) {
      break;
    }

    currentDir = dirname(currentDir);
  }

  return null;
}

export function getGlobalAgentsPath(): string {
  return join(homedir(), '.cursor', AGENTS_FILENAME);
}

export function getProjectAgentsPath(projectDir: string): string {
  return join(resolve(projectDir), AGENTS_FILENAME);
}
