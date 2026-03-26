const { error } = require('../utils/response');

const notFound = (req, res) => {
  error(res, `Route not found: ${req.method} ${req.url}`, 404);
};

module.exports = notFound;
