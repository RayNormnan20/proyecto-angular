const express = require('express');
const router = express.Router();
const quotationController = require('./quotation.controller');
const authenticateToken = require('../../middlewares/auth.middleware');
const checkPermission = require('../../middlewares/permission.middleware');

router.get('/', [authenticateToken, checkPermission('VER_PRODUCTOS')], quotationController.getQuotations);
router.post('/', [authenticateToken, checkPermission('VER_PRODUCTOS')], quotationController.createQuotation);
router.put('/:id', [authenticateToken, checkPermission('VER_PRODUCTOS')], quotationController.updateQuotation);
router.get('/:id/pdf', [authenticateToken, checkPermission('VER_PRODUCTOS')], quotationController.downloadQuotationPDF);
router.get('/:id', [authenticateToken, checkPermission('VER_PRODUCTOS')], quotationController.getQuotationById);
router.delete('/:id', [authenticateToken, checkPermission('ELIMINAR_PRODUCTO')], quotationController.deleteQuotation);

module.exports = router;
