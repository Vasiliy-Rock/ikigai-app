import { 
  users, ikigaiEntries, ikigaiResults,
  type User, type InsertUser,
  type IkigaiEntry, type InsertIkigaiEntry, type UpdateEntryRequest,
  type IkigaiResult, type InsertIkigaiResult
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  // Ikigai Entries
  getEntries(userId: string): Promise<IkigaiEntry[]>;
  getEntry(id: number): Promise<IkigaiEntry | undefined>;
  createEntry(entry: InsertIkigaiEntry): Promise<IkigaiEntry>;
  updateEntry(id: number, updates: UpdateEntryRequest): Promise<IkigaiEntry>;
  deleteEntry(id: number): Promise<void>;

  // Ikigai Results
  getLatestResult(userId: string): Promise<IkigaiResult | undefined>;
  createResult(result: InsertIkigaiResult): Promise<IkigaiResult>;
}

export class DatabaseStorage implements IStorage {
  // Entries
  async getEntries(userId: string): Promise<IkigaiEntry[]> {
    return await db.select().from(ikigaiEntries).where(eq(ikigaiEntries.userId, userId));
  }

  async getEntry(id: number): Promise<IkigaiEntry | undefined> {
    const [entry] = await db.select().from(ikigaiEntries).where(eq(ikigaiEntries.id, id));
    return entry;
  }

  async createEntry(entry: InsertIkigaiEntry): Promise<IkigaiEntry> {
    const [newEntry] = await db.insert(ikigaiEntries).values(entry).returning();
    return newEntry;
  }

  async updateEntry(id: number, updates: UpdateEntryRequest): Promise<IkigaiEntry> {
    const [updated] = await db
      .update(ikigaiEntries)
      .set(updates)
      .where(eq(ikigaiEntries.id, id))
      .returning();
    return updated;
  }

  async deleteEntry(id: number): Promise<void> {
    await db.delete(ikigaiEntries).where(eq(ikigaiEntries.id, id));
  }

  // Results
  async getLatestResult(userId: string): Promise<IkigaiResult | undefined> {
    const [result] = await db
      .select()
      .from(ikigaiResults)
      .where(eq(ikigaiResults.userId, userId))
      .orderBy(desc(ikigaiResults.createdAt))
      .limit(1);
    return result;
  }

  async createResult(result: InsertIkigaiResult): Promise<IkigaiResult> {
    const [newResult] = await db.insert(ikigaiResults).values(result).returning();
    return newResult;
  }
}

export const storage = new DatabaseStorage();
