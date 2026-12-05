// Allowed values used by several models (and later by the API).
// Keeping them in one place means we only change them here.

const UNITS = ['pcs', 'L', 'kg', 'g'];

const CATEGORIES = ['dairy', 'produce', 'bakery', 'meat', 'pantry', 'frozen', 'other'];

// USED = eaten in time, WASTED = thrown away, RESTOCKED = bought a new batch
const USAGE_TYPES = ['USED', 'WASTED', 'RESTOCKED'];

// Notification stages for one grocery: expires soon -> expires today -> expired
const NOTIFICATION_STAGES = ['SOON', 'TODAY', 'EXPIRED'];

module.exports = { UNITS, CATEGORIES, USAGE_TYPES, NOTIFICATION_STAGES };
