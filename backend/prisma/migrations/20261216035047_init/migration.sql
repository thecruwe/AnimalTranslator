-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "FeatureKind" AS ENUM ('signal', 'context');

-- CreateEnum
CREATE TYPE "EvidenceLevel" AS ENUM ('A', 'B', 'C');

-- CreateEnum
CREATE TYPE "Verification" AS ENUM ('verified', 'unverified');

-- CreateEnum
CREATE TYPE "Origin" AS ENUM ('seed', 'curator');

-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('active', 'revoked');

-- CreateEnum
CREATE TYPE "ConditionRole" AS ENUM ('required', 'supporting');

-- CreateEnum
CREATE TYPE "InterpretationOutcome" AS ENUM ('interpreted', 'insufficient_data', 'no_species_data');

-- CreateEnum
CREATE TYPE "FeedbackVerdict" AS ENUM ('fits', 'doesnt_fit');

-- CreateEnum
CREATE TYPE "AdaptationEventType" AS ENUM ('feedback_applied', 'curator_added', 'curator_revoked', 'reset_species', 'reset_all');

-- CreateTable
CREATE TABLE "Species" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latinName" TEXT NOT NULL,

    CONSTRAINT "Species_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feature" (
    "id" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "FeatureKind" NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "synonyms" TEXT[],
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Feature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "citation" TEXT NOT NULL,
    "authors" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "doi" TEXT,
    "isbn" TEXT,
    "url" TEXT,
    "evidenceLevel" "EvidenceLevel" NOT NULL,
    "verification" "Verification" NOT NULL,
    "verificationNote" TEXT,
    "origin" "Origin" NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rule" (
    "id" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "interpretation" TEXT NOT NULL,
    "baseWeight" DOUBLE PRECISION NOT NULL,
    "origin" "Origin" NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuleCondition" (
    "ruleId" TEXT NOT NULL,
    "featureId" TEXT NOT NULL,
    "role" "ConditionRole" NOT NULL,

    CONSTRAINT "RuleCondition_pkey" PRIMARY KEY ("ruleId","featureId")
);

-- CreateTable
CREATE TABLE "RuleSource" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "locator" TEXT NOT NULL,
    "paraphraseRu" TEXT NOT NULL,
    "origin" "Origin" NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "RuleSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterpretationLog" (
    "id" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "parsed" JSONB NOT NULL,
    "outcome" "InterpretationOutcome" NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterpretationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "interpretationId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,
    "verdict" "FeedbackVerdict" NOT NULL,
    "reason" TEXT,
    "appliedDelta" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RuleAdjustment" (
    "ruleId" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,
    "multiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "feedbackCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RuleAdjustment_pkey" PRIMARY KEY ("ruleId")
);

-- CreateTable
CREATE TABLE "AdaptationEvent" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "type" "AdaptationEventType" NOT NULL,
    "speciesId" TEXT,
    "ruleId" TEXT,
    "feedbackId" TEXT,
    "batchId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdaptationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Feature_speciesId_code_key" ON "Feature"("speciesId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Source_code_key" ON "Source"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Rule_speciesId_code_key" ON "Rule"("speciesId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "RuleSource_ruleId_sourceId_key" ON "RuleSource"("ruleId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "AdaptationEvent_seq_key" ON "AdaptationEvent"("seq");

-- AddForeignKey
ALTER TABLE "Feature" ADD CONSTRAINT "Feature_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "Species"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rule" ADD CONSTRAINT "Rule_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "Species"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleCondition" ADD CONSTRAINT "RuleCondition_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "Rule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleCondition" ADD CONSTRAINT "RuleCondition_featureId_fkey" FOREIGN KEY ("featureId") REFERENCES "Feature"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleSource" ADD CONSTRAINT "RuleSource_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "Rule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RuleSource" ADD CONSTRAINT "RuleSource_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
