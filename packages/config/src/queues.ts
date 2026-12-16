/** Web uygulaması ile worker arasında paylaşılan kuyruk adları ve iş verileri. */
export const ISSUE_INTRO_QUEUE = "issue-intro";

export interface IssueIntroJobData {
  issueId: string;
}
