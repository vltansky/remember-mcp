import { z } from 'zod';
import { readAgentsFile } from '../lib/agents-file.js';
import { getGlobalAgentsPath } from '../lib/path-resolver.js';

export const readMemorySchema = z.object({
  filePath: z.string().optional().describe('Path to AGENTS.md. Defaults to ~/.cursor/AGENTS.md'),
  section: z.string().optional().describe('Optional section to read. If omitted, returns entire file.'),
});

export type ReadMemoryInput = z.infer<typeof readMemorySchema>;

export async function readMemory(
  input: ReadMemoryInput
): Promise<{ success: boolean; filePath: string; content: string }> {
  const filePath = input.filePath || getGlobalAgentsPath();
  let content = await readAgentsFile(filePath);

  if (!content) {
    return {
      success: true,
      filePath,
      content: '',
    };
  }

  if (input.section) {
    const sectionContent = extractSection(content, input.section);
    return {
      success: true,
      filePath,
      content: sectionContent,
    };
  }

  return {
    success: true,
    filePath,
    content,
  };
}

function extractSection(content: string, section: string): string {
  const sectionHeader = section.startsWith('#') ? section : `## ${section}`;
  const lines = content.split('\n');
  const sectionIndex = lines.findIndex(
    line => line.trim().toLowerCase() === sectionHeader.toLowerCase()
  );

  if (sectionIndex === -1) {
    return '';
  }

  const result: string[] = [lines[sectionIndex]];

  for (let i = sectionIndex + 1; i < lines.length; i++) {
    if (lines[i].startsWith('#')) {
      break;
    }
    result.push(lines[i]);
  }

  return result.join('\n').trim();
}
