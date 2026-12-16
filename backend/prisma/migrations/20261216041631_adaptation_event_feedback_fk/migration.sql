-- AddForeignKey
ALTER TABLE "AdaptationEvent" ADD CONSTRAINT "AdaptationEvent_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
