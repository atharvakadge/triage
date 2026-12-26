const express = require('express');
const controller = require('../controllers/incident.controller');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const {
  createIncidentSchema,
  updateIncidentSchema,
  statusChangeSchema,
  noteSchema,
  idParamSchema,
  listQuerySchema,
} = require('../validators/incident.schemas');

const router = express.Router();

// Every incident route needs a logged-in user.
router.use(requireAuth);

router
  .route('/')
  .get(validate({ query: listQuerySchema }), asyncHandler(controller.list))
  .post(validate({ body: createIncidentSchema }), asyncHandler(controller.create));

router
  .route('/:id')
  .get(validate({ params: idParamSchema }), asyncHandler(controller.getById))
  .patch(validate({ params: idParamSchema, body: updateIncidentSchema }), asyncHandler(controller.update))
  .delete(validate({ params: idParamSchema }), asyncHandler(controller.remove));

router.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: statusChangeSchema }),
  asyncHandler(controller.changeStatus)
);

router.post(
  '/:id/updates',
  validate({ params: idParamSchema, body: noteSchema }),
  asyncHandler(controller.addUpdate)
);

module.exports = router;
