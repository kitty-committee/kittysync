CREATE TABLE "poll_options" (
	"pollId" uuid,
	"optionText" varchar(255) NOT NULL,
	"optionId" varchar(255),
	CONSTRAINT "poll_options_pkey" PRIMARY KEY("pollId","optionId")
);
--> statement-breakpoint
CREATE TABLE "polls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"documentId" uuid NOT NULL,
	"pollQuestion" varchar(255) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"pollId" uuid,
	"optionId" varchar(255) NOT NULL,
	"userId" uuid,
	CONSTRAINT "poll_votes_pkey" PRIMARY KEY("pollId","userId")
);
--> statement-breakpoint
ALTER TABLE "documents" DROP COLUMN IF EXISTS "content";
ALTER TABLE "poll_options" ADD CONSTRAINT "poll_options_pollId_polls_id_fkey" FOREIGN KEY ("pollId") REFERENCES "polls"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "polls" ADD CONSTRAINT "polls_documentId_documents_id_fkey" FOREIGN KEY ("documentId") REFERENCES "documents"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_pollId_polls_id_fkey" FOREIGN KEY ("pollId") REFERENCES "polls"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_pollId_optionId_poll_options_pollId_optionId_fkey" FOREIGN KEY ("pollId","optionId") REFERENCES "poll_options"("pollId","optionId") ON DELETE CASCADE;