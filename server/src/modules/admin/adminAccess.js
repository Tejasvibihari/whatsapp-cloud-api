function computeAdminAccess(adminDoc) {
  if (!adminDoc) {
    return {
      isRestricted: true,
      hasValidPlan: false,
      effectiveStatus: 'none',
      reason: 'Account not found.',
    };
  }

  if (!adminDoc.isActive) {
    return {
      isRestricted: true,
      hasValidPlan: false,
      effectiveStatus: 'suspended',
      reason:
        adminDoc.restrictionReason ||
        'Your account has been suspended by the Super Admin. Please use a valid plan or contact support to restore access.',
    };
  }

  const hasPlan = Boolean(adminDoc.plan);
  const start = adminDoc.planStartDate ? new Date(adminDoc.planStartDate) : null;
  const end = adminDoc.planEndDate ? new Date(adminDoc.planEndDate) : null;

  if (
    !hasPlan ||
    !start ||
    !end ||
    adminDoc.subscriptionStatus === 'none' ||
    adminDoc.subscriptionStatus === 'cancelled'
  ) {
    return {
      isRestricted: true,
      hasValidPlan: false,
      effectiveStatus: 'none',
      reason:
        'No active plan is assigned to your account. Please use a valid plan to enable platform features.',
    };
  }

  const now = Date.now();
  if (end.getTime() < now || adminDoc.subscriptionStatus === 'expired') {
    return {
      isRestricted: true,
      hasValidPlan: false,
      effectiveStatus: 'expired',
      reason:
        'Your subscription plan has expired. Please renew or upgrade to a valid plan to enable platform features.',
    };
  }

  if (start.getTime() > now) {
    return {
      isRestricted: true,
      hasValidPlan: false,
      effectiveStatus: 'upcoming',
      reason: `Your plan starts on ${start.toLocaleDateString('en-IN')}. Features will unlock automatically on the start date.`,
    };
  }

  return {
    isRestricted: false,
    hasValidPlan: true,
    effectiveStatus: adminDoc.subscriptionStatus || 'active',
    reason: null,
  };
}

module.exports = { computeAdminAccess };
