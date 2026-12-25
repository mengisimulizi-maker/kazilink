export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  interview: "Interview",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const JOB_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending: "Pending approval",
  published: "Published",
  rejected: "Rejected",
  closed: "Closed",
};

export const EMPLOYER_STATUS_LABELS: Record<string, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  success: "Verified",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const METHOD_LABELS: Record<string, string> = {
  mpesa: "M-Pesa",
  airtel: "Airtel Money",
  mixx: "Mixx by Yas",
  halopesa: "HaloPesa",
};