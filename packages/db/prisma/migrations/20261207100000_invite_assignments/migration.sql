-- CreateTable
CREATE TABLE "InviteAssignment" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,

    CONSTRAINT "InviteAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InviteAssignment_classId_idx" ON "InviteAssignment"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "InviteAssignment_inviteId_classId_key" ON "InviteAssignment"("inviteId", "classId");

-- AddForeignKey
ALTER TABLE "InviteAssignment" ADD CONSTRAINT "InviteAssignment_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "StaffInvite"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InviteAssignment" ADD CONSTRAINT "InviteAssignment_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
