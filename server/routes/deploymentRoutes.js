const router = require('express').Router();
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createDeploymentSchema } = require('../validators/deploymentValidator');
const c = require('../controllers/deploymentController');

router.use(auth);

router
  .route('/')
  .get(c.getDeployments)
  .post(validate(createDeploymentSchema), c.createDeployment);

router.delete('/:id', c.deleteDeployment);

module.exports = router;