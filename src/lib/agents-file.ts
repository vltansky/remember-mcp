import { readFile, writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { fileExists } from './path-resolver.js';

const DEFAULT_SECTION = '## Memories';
const DEFAULT_HEADER = '# AGENTS.md\n\nThis file contains memories and instructions for AI agents.\n\n';

type MemoryEntry = {
  memory: string;
  context?: string;
  tag?: string;
};

function formatMemoryEntry(entry: MemoryEntry): string {
  const { memory, context, tag } = entry;

  let line = '- ';
  if (tag) {
    line += `[${tag}] `;
  }
  line += memory;

  if (context) {
    line += `\n  - Context: ${context}`;
  }

  return line;
}

function ensureTrailingNewline(content: string): string {
  return content.endsWith('\n') ? content : content + '\n';
}

function findSectionIndex(lines: string[], section: string): number {
  const sectionHeader = section.startsWith('#') ? section : `## ${section}`;
  return lines.findIndex(line => line.trim().toLowerCase() === sectionHeader.toLowerCase());
}

function findNextSectionIndex(lines: string[], startIndex: number): number {
  for (let i = startIndex + 1; i < lines.length; i++) {
    if (lines[i].startsWith('#')) {
      return i;
    }
  }
  return lines.length;
}

export async function readAgentsFile(filePath: string): Promise<string> {
  if (!(await fileExists(filePath))) {
    return '';
  }
  return readFile(filePath, 'utf-8');
}

export async function writeAgentsFile(filePath: string, content: string): Promise<void> {
  await ensureDirectoryExists(filePath);
  await writeFile(filePath, content, 'utf-8');
}

export async function appendMemory(
  filePath: string,
  entry: MemoryEntry,
  section?: string
): Promise<void> {
  const targetSection = section || DEFAULT_SECTION;
  let content = await readAgentsFile(filePath);

  if (!content) {
    content = DEFAULT_HEADER + targetSection + '\n\n';
  }

  const formattedEntry = formatMemoryEntry(entry);
  const lines = content.split('\n');
  const sectionIndex = findSectionIndex(lines, targetSection);

  if (sectionIndex === -1) {
    const newContent = ensureTrailingNewline(content) + '\n' + targetSection + '\n\n' + formattedEntry + '\n';
    await ensureDirectoryExists(filePath);
    await writeFile(filePath, newContent, 'utf-8');
    return;
  }

  const nextSectionIndex = findNextSectionIndex(lines, sectionIndex);
  let insertIndex = nextSectionIndex;

  for (let i = nextSectionIndex - 1; i > sectionIndex; i--) {
    if (lines[i].trim() !== '') {
      insertIndex = i + 1;
      break;
    }
  }

  if (insertIndex === sectionIndex) {
    insertIndex = sectionIndex + 1;
  }

  lines.splice(insertIndex, 0, formattedEntry);
  const newContent = ensureTrailingNewline(lines.join('\n'));

  await ensureDirectoryExists(filePath);
  await writeFile(filePath, newContent, 'utf-8');
}

export async function ensureDirectoryExists(filePath: string): Promise<void> {
  const dir = dirname(filePath);
  await mkdir(dir, { recursive: true });
}
