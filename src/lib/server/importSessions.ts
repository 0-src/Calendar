import { randomUUID } from 'node:crypto';
import type { ParsedImportRow } from './importParsing';

const SESSION_TTL_MS = 30 * 60 * 1000;

export interface ImportSession {
	id: string;
	filename: string;
	fileType: 'csv' | 'ofx';
	accountId: number;
	rawContent?: string;
	rows?: ParsedImportRow[];
	columnMappingJson?: string;
	createdAt: number;
}

const sessions = new Map<string, ImportSession>();

function discardExpiredSessions() {
	const cutoff = Date.now() - SESSION_TTL_MS;
	for (const [id, session] of sessions) {
		if (session.createdAt < cutoff) sessions.delete(id);
	}
}

export function createImportSession(input: Omit<ImportSession, 'id' | 'createdAt'>): ImportSession {
	discardExpiredSessions();
	const session = { ...input, id: randomUUID(), createdAt: Date.now() };
	sessions.set(session.id, session);
	return session;
}

export function getImportSession(id: string): ImportSession | null {
	discardExpiredSessions();
	return sessions.get(id) ?? null;
}

export function updateImportSession(
	id: string,
	update: Partial<ImportSession>
): ImportSession | null {
	const current = getImportSession(id);
	if (!current) return null;
	const session = { ...current, ...update, id: current.id, createdAt: current.createdAt };
	sessions.set(id, session);
	return session;
}

export function deleteImportSession(id: string) {
	sessions.delete(id);
}
