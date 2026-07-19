package com.applylog.jobpostingattachment;

import com.applylog.jobposting.JobPosting;

public interface JobPostingAttachmentCleanup {
    void deleteAllFor(JobPosting jobPosting);
}
