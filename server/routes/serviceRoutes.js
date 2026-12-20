const router = require('express').Router();
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createServiceSchema,
  updateServiceSchema,
} = require('../validators/serviceValidator');
const {
  serviceQuerySchema,
  objectIdParamsSchema,
} = require('../validators/queryValidator');
const c = require('../controllers/serviceController');

router.use(auth);

router
  .route('/')
  .get(validate(serviceQuerySchema, 'query'), c.getServices)
  .post(validate(createServiceSchema), c.createService);

router
  .route('/:id')
  .get(validate(objectIdParamsSchema, 'params'), c.getService)
  .put(validate(objectIdParamsSchema, 'params'), validate(updateServiceSchema), c.updateService)
  .delete(validate(objectIdParamsSchema, 'params'), c.deleteService);

module.exports = router;