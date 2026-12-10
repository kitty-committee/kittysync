import { pgTable, uuid, varchar, bytea, char, text, foreignKey, primaryKey } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
    id: uuid().primaryKey().notNull().defaultRandom(),
    name: varchar({ length: 255 }).notNull().unique(),
    password: varchar({ length: 60 }).notNull(),
    color: char({ length: 7 }).notNull(),
});

/**
    Define the documents table
    contains the following columns:
    - id: UUID, primary key, not null, default random
    - title: varchar(255), not null
    - body: text, not null, defaults to empty string (used for full-text search)
    - authorId: UUID, not null, references users.id, on delete cascade
    - yDocState: binary Yjs document state
    - tsv: tsvector (generated, not managed by Drizzle - see migration)
*/
export const documentsTable = pgTable("documents", {
    id: uuid().primaryKey().notNull().defaultRandom(),
    title: varchar({ length: 255 }).notNull(),
    authorId: uuid()
        .notNull()
        .references(() => usersTable.id, { onDelete: "cascade" }),
    yDocState: bytea(),
    body: text().notNull().default(""),
});

export const pollTable = pgTable("polls", {
    id: uuid().primaryKey().notNull().defaultRandom(),
    documentId: uuid()
        .notNull()
        .references(() => documentsTable.id, { onDelete: "cascade" }),
    pollQuestion: varchar({ length: 255 }).notNull(),
});

export const pollOptionTable = pgTable(
    "poll_options",
    {
        pollId: uuid()
            .notNull()
            .references(() => pollTable.id, { onDelete: "cascade" }),
        optionText: varchar({ length: 255 }).notNull(),
        optionId: varchar({ length: 255 }).notNull(),
    },
    (table) => [primaryKey({ columns: [table.pollId, table.optionId] })],
);

export const pollVoteTable = pgTable(
    "poll_votes",
    {
        pollId: uuid()
            .notNull()
            .references(() => pollTable.id, { onDelete: "cascade" }),
        optionId: varchar({ length: 255 }).notNull(),
        userId: uuid()
            .notNull()
            .references(() => usersTable.id, { onDelete: "cascade" }),
    },
    (table) => [
        // One vote per user per poll
        primaryKey({ columns: [table.pollId, table.userId] }),

        // Ensures this option belongs to this poll
        foreignKey({
            columns: [table.pollId, table.optionId],
            foreignColumns: [pollOptionTable.pollId, pollOptionTable.optionId],
        }).onDelete("cascade"),
    ],
);

export type InsertUser = typeof usersTable.$inferInsert;
export type SelectUser = typeof usersTable.$inferSelect;
