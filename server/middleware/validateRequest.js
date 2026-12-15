const { validationResult } = require('express-validator');

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array();
    return res.status(400).json({
      success: false,
      message: errors[0].msg,
      field: errors[0].path,
      errors: errors.map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  return next();
}

module.exports = {
  validateRequest,
};
