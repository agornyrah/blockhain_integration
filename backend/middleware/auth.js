// Session-based authentication middleware
const requireAuth = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();
  }
  res.status(401).json({ success: false, error: 'Unauthorized' });
};

// Alias for backward compatibility
const isAuthenticated = requireAuth;

// Authorization middleware for specific roles
const isAuthorized = (...roles) => {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }
    
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({ 
        success: false, 
        error: 'Forbidden - Insufficient permissions' 
      });
    }
    
    next();
  };
};

module.exports = {
  requireAuth,
  isAuthenticated,
  isAuthorized
};