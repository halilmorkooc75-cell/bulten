/** Web uygulaması ile worker arasında paylaşılan kuyruk adları ve iş verileri. */
export const ISSUE_INTRO_QUEUE = "issue-intro";

export interface IssueIntroJobData {
  issueId: string;
}

/** Zamanı gelen bülteni abonelere gönderir. */
export const SEND_ISSUE_QUEUE = "send-issue";

export interface SendIssueJobData {
  issueId: string;
  /** Doluysa bülten yalnızca bu adrese "[Test]" olarak gönderilir. */
  testRecipient?: string;
}

/** Admin panelindeki "Test e-postası gönder" işinin adı. */
export const SEND_TEST_JOB = "send-test";
