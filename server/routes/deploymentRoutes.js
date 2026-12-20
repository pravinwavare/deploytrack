const router = require('express').Router();
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createDeploymentSchema } = require('../validators/deploymentValidator');
const {
  deploymentQuerySchema,
  objectIdParamsSchema,
} = require('../validators/queryValidator');
const c = require('../controllers/deploymentController');

router.use(auth);

router
  .route('/')
  .get(validate(deploymentQuerySchema, 'query'), c.getDeployments)
  .post(validate(createDeploymentSchema), c.createDeployment);

router.delete('/:id', validate(objectIdParamsSchema, 'params'), c.deleteDeployment);

module.exports = router;