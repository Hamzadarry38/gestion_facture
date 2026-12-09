const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),

  // General API
  api: {
    getPendingInvoices: (companyCode, userId) => ipcRenderer.invoke('api:invoices:getPending', companyCode, userId),
  },

  // Database API for MRY
  db: {
    // Clients
    searchClients: (query) => ipcRenderer.invoke('db:clients:search', query),
    getAllClients: () => ipcRenderer.invoke('db:clients:getAll'),
    deleteClient: (clientId) => ipcRenderer.invoke('db:clients:delete', clientId),

    // Invoices
    createInvoice: (data) => ipcRenderer.invoke('db:invoices:create', data),
    getInvoiceById: (id, userEmail) => ipcRenderer.invoke('db:invoices:getById', id, userEmail),
    getAllInvoices: (companyCode) => ipcRenderer.invoke('db:invoices:getAll', companyCode),
    updateInvoice: (id, data) => ipcRenderer.invoke('db:invoices:update', id, data),
    deleteInvoice: (id) => ipcRenderer.invoke('db:invoices:delete', id),
    getNextInvoiceNumber: (companyCode, documentType, year) =>
      ipcRenderer.invoke('db:invoices:getNextNumber', companyCode, documentType, year),

    // Attachments
    addAttachment: (invoiceId, filename, fileType, fileData, filePath, fileSize) =>
      ipcRenderer.invoke('db:attachments:add', invoiceId, filename, fileType, fileData, filePath, fileSize),
    getAttachment: (id) => ipcRenderer.invoke('db:attachments:get', id),
    deleteAttachment: (id) => ipcRenderer.invoke('db:attachments:delete', id),
    getAttachmentsByInvoice: (invoiceId) => ipcRenderer.invoke('db:attachments:getByInvoice', invoiceId),

    // MRY Order Prefixes
    getMryOrderPrefixes: () => ipcRenderer.invoke('db:mryOrderPrefixes:getAll'),
    addMryOrderPrefix: (prefix) => ipcRenderer.invoke('db:mryOrderPrefixes:add', prefix),
    deleteMryOrderPrefix: (prefix) => ipcRenderer.invoke('db:mryOrderPrefixes:delete', prefix),

    // MRY Missing Numbers
    getMryMissingNumbers: (year) => ipcRenderer.invoke('db:mry:getMissingNumbers', year),
    getMryMissingDevisNumbers: (year) => ipcRenderer.invoke('db:mry:getMissingDevisNumbers', year),

    // Invoice Metadata (featured & private notes)
    updateInvoiceMetadata: (id, metadata) => ipcRenderer.invoke('db:updateInvoiceMetadata', id, metadata),

    // Notes
    saveNote: (invoiceId, noteText) => ipcRenderer.invoke('db:saveNote', invoiceId, noteText),
    getNote: (invoiceId) => ipcRenderer.invoke('db:getNote', invoiceId),
    deleteNote: (invoiceId) => ipcRenderer.invoke('db:deleteNote', invoiceId),

    // Audit Log
    getAuditLog: (invoiceId) => ipcRenderer.invoke('db:getAuditLog', invoiceId),
    addAuditLog: (invoiceId, action, userId, userName, userEmail, changes) =>
      ipcRenderer.invoke('db:auditLog:add', invoiceId, action, userId, userName, userEmail, changes),

    // Backup & Restore
    exportDatabase: () => ipcRenderer.invoke('db:backup:export'),
    importDatabase: () => ipcRenderer.invoke('db:backup:import'),

    // Delete all data
    deleteAllData: () => ipcRenderer.invoke('db:deleteAllData'),

    // Migration to Postgres
    migrateToPostgres: (pgConfig) => ipcRenderer.invoke('db:migrate:postgres', pgConfig),

    // Validation & Users
    getPendingInvoices: () => ipcRenderer.invoke('api:invoices:getPending', 'MRY'),
    validateInvoice: (id, status, userEmail) => ipcRenderer.invoke('api:invoices:validate', id, status, userEmail),
    getUsers: () => ipcRenderer.invoke('users:getAll'),
    getUsers: () => ipcRenderer.invoke('users:getAll'),
    updateUserPermissions: (id, canAutoValidate) => ipcRenderer.invoke('users:updatePermissions', id, canAutoValidate),

    // Partial Payments
    getInvoicePayments: (invoiceId) => ipcRenderer.invoke('db:invoices:getPayments', invoiceId),
    addInvoicePayment: (invoiceId, paymentData) => ipcRenderer.invoke('db:invoices:addPayment', invoiceId, paymentData),
    deleteInvoicePayment: (invoiceId, paymentId) => ipcRenderer.invoke('db:invoices:deletePayment', invoiceId, paymentId),

    // Delivery Persons
    deliveryPersons: {
      getAll: (company) => ipcRenderer.invoke('db:deliveryPersons:getAll', company),
      add: (name, company) => ipcRenderer.invoke('db:deliveryPersons:add', name, company)
    }
  },

  // Users API
  users: {
    register: (name, email, password) => ipcRenderer.invoke('users:register', { name, email, password }),
    login: (email, password) => ipcRenderer.invoke('users:login', { email, password }),
    hasUsers: () => ipcRenderer.invoke('users:hasUsers'),
    getAll: () => ipcRenderer.invoke('users:getAll'),
    count: () => ipcRenderer.invoke('users:count'),
    updatePassword: (email, oldPassword, newPassword) => ipcRenderer.invoke('users:updatePassword', { email, oldPassword, newPassword }),
    updatePermission: (id, permission, value) => ipcRenderer.invoke('users:updatePermissions', id, value),
    deleteUser: (id) => ipcRenderer.invoke('users:delete', id)
  },

  // Database API for CHAIMAE
  dbChaimae: {
    // Clients
    searchClients: (query) => ipcRenderer.invoke('db:chaimae:clients:search', query),
    getAllClients: () => ipcRenderer.invoke('db:chaimae:clients:getAll'),
    deleteClient: (clientId) => ipcRenderer.invoke('db:chaimae:clients:delete', clientId),

    // Invoices
    createInvoice: (data) => ipcRenderer.invoke('db:chaimae:invoices:create', data),
    getInvoiceById: (id, userEmail) => ipcRenderer.invoke('db:chaimae:invoices:getById', id, userEmail),
    getAllInvoices: () => ipcRenderer.invoke('db:chaimae:invoices:getAll'),
    updateInvoice: (id, data) => ipcRenderer.invoke('db:chaimae:invoices:update', id, data),
    deleteInvoice: (id) => ipcRenderer.invoke('db:chaimae:invoices:delete', id),
    getNextInvoiceNumber: (documentType, year) =>
      ipcRenderer.invoke('db:chaimae:invoices:getNextNumber', documentType, year),
    getAvailableYears: () => ipcRenderer.invoke('db:chaimae:invoices:getAvailableYears'),

    // Attachments
    addAttachment: (invoiceId, filename, fileType, fileData, filePath, fileSize) =>
      ipcRenderer.invoke('db:chaimae:attachments:add', invoiceId, filename, fileType, fileData, filePath, fileSize),
    getAttachment: (id) => ipcRenderer.invoke('db:chaimae:attachments:get', id),
    deleteAttachment: (id) => ipcRenderer.invoke('db:chaimae:attachments:delete', id),
    getAttachmentsByInvoice: (invoiceId) => ipcRenderer.invoke('db:chaimae:attachments:getByInvoice', invoiceId),

    // Global Invoices (Factures Globales)
    createGlobalInvoice: (data) => ipcRenderer.invoke('db:chaimae:globalInvoices:create', data),
    getGlobalInvoiceById: (id) => ipcRenderer.invoke('db:chaimae:globalInvoices:getById', id),
    getAllGlobalInvoices: () => ipcRenderer.invoke('db:chaimae:globalInvoices:getAll'),

    // Validation
    getPendingInvoices: () => ipcRenderer.invoke('api:invoices:getPending', 'CHAIMAE'),
    validateInvoice: (id, status, userEmail) => ipcRenderer.invoke('api:invoices:validate', id, status, userEmail),
    updateGlobalInvoice: (id, data) => ipcRenderer.invoke('db:chaimae:globalInvoices:update', id, data),
    deleteGlobalInvoice: (id) => ipcRenderer.invoke('db:chaimae:globalInvoices:delete', id),
    getBonsByClient: (clientId) => ipcRenderer.invoke('db:chaimae:globalInvoices:getBonsByClient', clientId),
    checkBonNumeroExists: (numero) => ipcRenderer.invoke('db:chaimae:globalInvoices:checkBonNumeroExists', numero),

    // Prefixes
    getAllPrefixes: () => ipcRenderer.invoke('db:chaimae:prefixes:getAll'),
    addPrefix: (prefix) => ipcRenderer.invoke('db:chaimae:prefixes:add', prefix),
    deletePrefix: (prefix) => ipcRenderer.invoke('db:chaimae:prefixes:delete', prefix),

    // Order Prefixes
    getOrderPrefixes: () => ipcRenderer.invoke('db:chaimae:orderPrefixes:getAll'),
    addOrderPrefix: (prefix) => ipcRenderer.invoke('db:chaimae:orderPrefixes:add', prefix),
    deleteOrderPrefix: (prefix) => ipcRenderer.invoke('db:chaimae:orderPrefixes:delete', prefix),

    // Simple Order Prefixes
    getSimpleOrderPrefixes: () => ipcRenderer.invoke('db:chaimae:simpleOrderPrefixes:getAll'),
    addSimpleOrderPrefix: (prefix) => ipcRenderer.invoke('db:chaimae:simpleOrderPrefixes:add', prefix),
    deleteSimpleOrderPrefix: (prefix) => ipcRenderer.invoke('db:chaimae:simpleOrderPrefixes:delete', prefix),

    // Missing Numbers
    getMissingNumbers: (year) => ipcRenderer.invoke('db:chaimae:getMissingNumbers', year),
    getMissingDevisNumbers: (year) => ipcRenderer.invoke('db:chaimae:getMissingDevisNumbers', year),
    getMissingOrderNumbers: () => ipcRenderer.invoke('db:chaimae:getMissingOrderNumbers'),
    getMissingBonLivraisonNumbers: (year) => ipcRenderer.invoke('db:chaimae:getMissingBonLivraisonNumbers', year),

    // Invoice Metadata (featured & private notes)
    updateInvoiceMetadata: (id, metadata) => ipcRenderer.invoke('db:chaimae:updateInvoiceMetadata', id, metadata),

    // Notes
    saveNote: (invoiceId, noteText) => ipcRenderer.invoke('db:chaimae:saveNote', invoiceId, noteText),
    getNote: (invoiceId) => ipcRenderer.invoke('db:chaimae:getNote', invoiceId),
    deleteNote: (invoiceId) => ipcRenderer.invoke('db:chaimae:deleteNote', invoiceId),

    // Audit Log
    getAuditLog: (invoiceId) => ipcRenderer.invoke('db:chaimae:getAuditLog', invoiceId),
    addAuditLog: (invoiceId, action, userId, userName, userEmail, changes) =>
      ipcRenderer.invoke('db:chaimae:auditLog:add', invoiceId, action, userId, userName, userEmail, changes),

    // Backup & Restore
    exportDatabase: () => ipcRenderer.invoke('db:chaimae:backup:export'),
    importDatabase: () => ipcRenderer.invoke('db:chaimae:backup:import'),

    // Delete all data
    deleteAllData: () => ipcRenderer.invoke('db:chaimae:deleteAllData'),

    // Delivery Persons
    getDeliveryPersons: (company) => ipcRenderer.invoke('db:chaimae:deliveryPersons:getAll', company),
    addDeliveryPerson: (name, company) => ipcRenderer.invoke('db:chaimae:deliveryPersons:add', name, company),

    // Validation & Users
    getPendingInvoices: () => ipcRenderer.invoke('db:chaimae:invoices:getPending'),
    validateInvoice: (id, status, userEmail) => ipcRenderer.invoke('db:chaimae:invoices:validate', id, status, userEmail),
    getUsers: () => ipcRenderer.invoke('users:getAll'),
    updateUserPermissions: (id, canAutoValidate) => ipcRenderer.invoke('users:updatePermissions', id, canAutoValidate),

    // Partial Payments
    getInvoicePayments: (invoiceId) => ipcRenderer.invoke('db:chaimae:invoices:getPayments', invoiceId),
    addInvoicePayment: (invoiceId, paymentData) => ipcRenderer.invoke('db:chaimae:invoices:addPayment', invoiceId, paymentData),
    deleteInvoicePayment: (invoiceId, paymentId) => ipcRenderer.invoke('db:chaimae:invoices:deletePayment', invoiceId, paymentId)
  },

  // Database API for MULTI
  dbMulti: {
    // Clients
    searchClients: (query) => ipcRenderer.invoke('dbMulti:searchClients', query),
    getAllClients: () => ipcRenderer.invoke('dbMulti:getAllClients'),
    deleteClient: (clientId) => ipcRenderer.invoke('dbMulti:deleteClient', clientId),

    // Invoices
    createInvoice: (data) => ipcRenderer.invoke('dbMulti:createInvoice', data),
    getInvoiceById: (id, userEmail) => ipcRenderer.invoke('dbMulti:getInvoice', id, userEmail),
    getAllInvoices: (companyCode) => ipcRenderer.invoke('dbMulti:getAllInvoices', companyCode),
    updateInvoice: (id, data) => ipcRenderer.invoke('dbMulti:updateInvoice', id, data),
    deleteInvoice: (id) => ipcRenderer.invoke('dbMulti:deleteInvoice', id),
    getNextInvoiceNumber: (companyCode, documentType, year) =>
      ipcRenderer.invoke('dbMulti:getNextInvoiceNumber', companyCode, documentType, year),

    // Attachments
    addAttachment: (invoiceId, filename, fileType, fileData, filePath, fileSize) =>
      ipcRenderer.invoke('dbMulti:addAttachment', invoiceId, filename, fileType, fileData, filePath, fileSize),
    getAttachment: (id) => ipcRenderer.invoke('dbMulti:getAttachment', id),
    deleteAttachment: (id) => ipcRenderer.invoke('dbMulti:deleteAttachment', id),
    getAttachmentsByInvoice: (invoiceId) => ipcRenderer.invoke('dbMulti:getAttachmentsByInvoice', invoiceId),

    // MULTI Order Prefixes
    getMultiOrderPrefixes: () => ipcRenderer.invoke('dbMulti:multiOrderPrefixes:getAll'),
    addMultiOrderPrefix: (prefix) => ipcRenderer.invoke('dbMulti:multiOrderPrefixes:add', prefix),
    deleteMultiOrderPrefix: (prefix) => ipcRenderer.invoke('dbMulti:multiOrderPrefixes:delete', prefix),

    // MULTI Missing Numbers
    getMultiMissingNumbers: (year) => ipcRenderer.invoke('dbMulti:getMissingNumbers', year),
    getMultiMissingDevisNumbers: (year) => ipcRenderer.invoke('dbMulti:getMissingDevisNumbers', year),

    // Invoice Metadata (featured & private notes)
    updateInvoiceMetadata: (id, metadata) => ipcRenderer.invoke('dbMulti:updateInvoiceMetadata', id, metadata),

    // Partial Payments
    getInvoicePayments: (invoiceId) => ipcRenderer.invoke('dbMulti:getInvoicePayments', invoiceId),
    addInvoicePayment: (invoiceId, paymentData) => ipcRenderer.invoke('dbMulti:addInvoicePayment', invoiceId, paymentData),
    deleteInvoicePayment: (invoiceId, paymentId) => ipcRenderer.invoke('dbMulti:deleteInvoicePayment', invoiceId, paymentId),

    // Notes
    saveNote: (invoiceId, noteText) => ipcRenderer.invoke('dbMulti:saveNote', invoiceId, noteText),
    getNote: (invoiceId) => ipcRenderer.invoke('dbMulti:getNote', invoiceId),
    deleteNote: (invoiceId) => ipcRenderer.invoke('dbMulti:deleteNote', invoiceId),

    // Audit Log
    getAuditLog: (invoiceId) => ipcRenderer.invoke('dbMulti:getAuditLog', invoiceId),
    addAuditLog: (invoiceId, action, userId, userName, userEmail, changes) =>
      ipcRenderer.invoke('dbMulti:auditLog:add', invoiceId, action, userId, userName, userEmail, changes),

    // Backup & Restore
    exportDatabase: () => ipcRenderer.invoke('db:multi:backup:export'),
    importDatabase: () => ipcRenderer.invoke('db:multi:backup:import'),

    // Delete all data
    deleteAllData: () => ipcRenderer.invoke('dbMulti:deleteAllData'),

    // Validation & Users
    getPendingInvoices: () => ipcRenderer.invoke('api:invoices:getPending', 'MULTI'),
    validateInvoice: (id, status, userEmail) => ipcRenderer.invoke('api:invoices:validate', id, status, userEmail),
    getUsers: () => ipcRenderer.invoke('users:getAll'),
    updateUserPermissions: (id, canAutoValidate) => ipcRenderer.invoke('users:updatePermissions', id, canAutoValidate)
  },

  // Database API for CAP NORD CHANTIERS (same features as MULTI, company_code 'CAPNORD')
  dbCapNord: {
    // Clients
    searchClients: (query) => ipcRenderer.invoke('dbCapNord:searchClients', query),
    getAllClients: () => ipcRenderer.invoke('dbCapNord:getAllClients'),
    deleteClient: (clientId) => ipcRenderer.invoke('dbCapNord:deleteClient', clientId),

    // Invoices
    createInvoice: (data) => ipcRenderer.invoke('dbCapNord:createInvoice', data),
    getInvoiceById: (id, userEmail) => ipcRenderer.invoke('dbCapNord:getInvoice', id, userEmail),
    getAllInvoices: (companyCode) => ipcRenderer.invoke('dbCapNord:getAllInvoices', companyCode),
    updateInvoice: (id, data) => ipcRenderer.invoke('dbCapNord:updateInvoice', id, data),
    deleteInvoice: (id) => ipcRenderer.invoke('dbCapNord:deleteInvoice', id),
    getNextInvoiceNumber: (companyCode, documentType, year) =>
      ipcRenderer.invoke('dbCapNord:getNextInvoiceNumber', companyCode, documentType, year),

    // Attachments
    addAttachment: (invoiceId, filename, fileType, fileData, filePath, fileSize) =>
      ipcRenderer.invoke('dbCapNord:addAttachment', invoiceId, filename, fileType, fileData, filePath, fileSize),
    getAttachment: (id) => ipcRenderer.invoke('dbCapNord:getAttachment', id),
    deleteAttachment: (id) => ipcRenderer.invoke('dbCapNord:deleteAttachment', id),
    getAttachmentsByInvoice: (invoiceId) => ipcRenderer.invoke('dbCapNord:getAttachmentsByInvoice', invoiceId),

    // CAP NORD Order Prefixes
    getCapNordOrderPrefixes: () => ipcRenderer.invoke('dbCapNord:capnordOrderPrefixes:getAll'),
    addCapNordOrderPrefix: (prefix) => ipcRenderer.invoke('dbCapNord:capnordOrderPrefixes:add', prefix),
    deleteCapNordOrderPrefix: (prefix) => ipcRenderer.invoke('dbCapNord:capnordOrderPrefixes:delete', prefix),

    // CAP NORD Missing Numbers
    getCapNordMissingNumbers: (year) => ipcRenderer.invoke('dbCapNord:getMissingNumbers', year),
    getCapNordMissingDevisNumbers: (year) => ipcRenderer.invoke('dbCapNord:getMissingDevisNumbers', year),

    // Invoice Metadata (featured & private notes)
    updateInvoiceMetadata: (id, metadata) => ipcRenderer.invoke('dbCapNord:updateInvoiceMetadata', id, metadata),

    // Partial Payments
    getInvoicePayments: (invoiceId) => ipcRenderer.invoke('dbCapNord:getInvoicePayments', invoiceId),
    addInvoicePayment: (invoiceId, paymentData) => ipcRenderer.invoke('dbCapNord:addInvoicePayment', invoiceId, paymentData),
    deleteInvoicePayment: (invoiceId, paymentId) => ipcRenderer.invoke('dbCapNord:deleteInvoicePayment', invoiceId, paymentId),

    // Notes
    saveNote: (invoiceId, noteText) => ipcRenderer.invoke('dbCapNord:saveNote', invoiceId, noteText),
    getNote: (invoiceId) => ipcRenderer.invoke('dbCapNord:getNote', invoiceId),
    deleteNote: (invoiceId) => ipcRenderer.invoke('dbCapNord:deleteNote', invoiceId),

    // Audit Log
    getAuditLog: (invoiceId) => ipcRenderer.invoke('dbCapNord:getAuditLog', invoiceId),
    addAuditLog: (invoiceId, action, userId, userName, userEmail, changes) =>
      ipcRenderer.invoke('dbCapNord:auditLog:add', invoiceId, action, userId, userName, userEmail, changes),

    // Backup & Restore
    exportDatabase: () => ipcRenderer.invoke('db:capnord:backup:export'),
    importDatabase: () => ipcRenderer.invoke('db:capnord:backup:import'),

    // Delete all data
    deleteAllData: () => ipcRenderer.invoke('dbCapNord:deleteAllData'),

    // Validation & Users
    getPendingInvoices: () => ipcRenderer.invoke('api:invoices:getPending', 'CAPNORD'),
    validateInvoice: (id, status, userEmail) => ipcRenderer.invoke('api:invoices:validate', id, status, userEmail),
    getUsers: () => ipcRenderer.invoke('users:getAll'),
    updateUserPermissions: (id, canAutoValidate) => ipcRenderer.invoke('users:updatePermissions', id, canAutoValidate)
  },

  // Database API for SMART SERVICES
  dbSmartS: {
    // Devis Numbers
    checkDevisExists: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:exists', devisNumber, year),
    addDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:add', devisNumber, year),
    getDevisByYear: (year) => ipcRenderer.invoke('db:smarts:devis:getByYear', year),
    getAllDevis: () => ipcRenderer.invoke('db:smarts:devis:getAll'),
    getLastDevisNumber: (year) => ipcRenderer.invoke('db:smarts:devis:getLast', year),
    getMaxDevisNumber: (year) => ipcRenderer.invoke('db:smarts:devis:getMax', year),
    deleteDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:delete', devisNumber, year),
    clearAllDevis: () => ipcRenderer.invoke('db:smarts:devis:clearAll'),

    // PDF Files
    savePdfPath: (devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:smarts:pdf:savePath', devisNumber, year, filePath, createdBy),
    getPdfPath: (devisNumber, year) => ipcRenderer.invoke('db:smarts:pdf:getPath', devisNumber, year),
    deletePdfPath: (devisNumber, year) => ipcRenderer.invoke('db:smarts:pdf:deletePath', devisNumber, year),
    uploadPdf: (pdfBlob, filename) => ipcRenderer.invoke('db:smarts:pdf:upload', pdfBlob, filename),

    // PDF Settings
    getPdfSettings: () => ipcRenderer.invoke('db:smarts:pdfSettings:get'),
    savePdfSettings: (percentage, productNames) => ipcRenderer.invoke('db:smarts:pdfSettings:save', percentage, productNames)
  },

  // Database API for MSH3 SERVICES
  dbMsh3: {
    // Devis Numbers
    checkDevisExists: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:exists', devisNumber, year),
    addDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:add', devisNumber, year),
    getDevisByYear: (year) => ipcRenderer.invoke('db:msh3:devis:getByYear', year),
    getAllDevis: () => ipcRenderer.invoke('db:msh3:devis:getAll'),
    getLastDevisNumber: (year) => ipcRenderer.invoke('db:msh3:devis:getLast', year),
    getMaxDevisNumber: (year) => ipcRenderer.invoke('db:msh3:devis:getMax', year),
    deleteDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:delete', devisNumber, year),
    clearAllDevis: () => ipcRenderer.invoke('db:msh3:devis:clearAll'),

    // PDF Files
    savePdfPath: (devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:msh3:pdf:savePath', devisNumber, year, filePath, createdBy),
    getPdfPath: (devisNumber, year) => ipcRenderer.invoke('db:msh3:pdf:getPath', devisNumber, year),
    deletePdfPath: (devisNumber, year) => ipcRenderer.invoke('db:msh3:pdf:deletePath', devisNumber, year),

    // PDF Settings
    getPdfSettings: () => ipcRenderer.invoke('db:msh3:pdfSettings:get'),
    savePdfSettings: (percentage, productNames) => ipcRenderer.invoke('db:msh3:pdfSettings:save', percentage, productNames)
  },

  // Legacy aliases for backward compatibility (after renaming skm->smarts, saaiss->msh3)
  dbSkm: {
    checkDevisExists: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:exists', devisNumber, year),
    addDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:add', devisNumber, year),
    getDevisByYear: (year) => ipcRenderer.invoke('db:smarts:devis:getByYear', year),
    getAllDevis: () => ipcRenderer.invoke('db:smarts:devis:getAll'),
    getLastDevisNumber: (year) => ipcRenderer.invoke('db:smarts:devis:getLast', year),
    getMaxDevisNumber: (year) => ipcRenderer.invoke('db:smarts:devis:getMax', year),
    deleteDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:smarts:devis:delete', devisNumber, year),
    clearAllDevis: () => ipcRenderer.invoke('db:smarts:devis:clearAll'),
    savePdfPath: (devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:smarts:pdf:savePath', devisNumber, year, filePath, createdBy),
    getPdfPath: (devisNumber, year) => ipcRenderer.invoke('db:smarts:pdf:getPath', devisNumber, year),
    deletePdfPath: (devisNumber, year) => ipcRenderer.invoke('db:smarts:pdf:deletePath', devisNumber, year),

    // PDF Settings
    getPdfSettings: () => ipcRenderer.invoke('db:smarts:pdfSettings:get'),
    savePdfSettings: (percentage, productNames) => ipcRenderer.invoke('db:smarts:pdfSettings:save', percentage, productNames)
  },

  dbSaaiss: {
    checkDevisExists: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:exists', devisNumber, year),
    addDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:add', devisNumber, year),
    getDevisByYear: (year) => ipcRenderer.invoke('db:msh3:devis:getByYear', year),
    getAllDevis: () => ipcRenderer.invoke('db:msh3:devis:getAll'),
    getLastDevisNumber: (year) => ipcRenderer.invoke('db:msh3:devis:getLast', year),
    getMaxDevisNumber: (year) => ipcRenderer.invoke('db:msh3:devis:getMax', year),
    deleteDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:msh3:devis:delete', devisNumber, year),
    clearAllDevis: () => ipcRenderer.invoke('db:msh3:devis:clearAll'),
    savePdfPath: (devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:msh3:pdf:savePath', devisNumber, year, filePath, createdBy),
    getPdfPath: (devisNumber, year) => ipcRenderer.invoke('db:msh3:pdf:getPath', devisNumber, year),
    deletePdfPath: (devisNumber, year) => ipcRenderer.invoke('db:msh3:pdf:deletePath', devisNumber, year),

    // PDF Settings
    getPdfSettings: () => ipcRenderer.invoke('db:msh3:pdfSettings:get'),
    savePdfSettings: (percentage, productNames) => ipcRenderer.invoke('db:msh3:pdfSettings:save', percentage, productNames)
  },

  // Database API for BEN ALI
  dbBenAli: {
    // Devis Numbers
    checkDevisExists: (devisNumber, year) => ipcRenderer.invoke('db:benali:devis:exists', devisNumber, year),
    addDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:benali:devis:add', devisNumber, year),
    getDevisByYear: (year) => ipcRenderer.invoke('db:benali:devis:getByYear', year),
    getAllDevis: () => ipcRenderer.invoke('db:benali:devis:getAll'),
    getLastDevisNumber: (year) => ipcRenderer.invoke('db:benali:devis:getLast', year),
    getMaxDevisNumber: (year) => ipcRenderer.invoke('db:benali:devis:getMax', year),
    deleteDevisNumber: (devisNumber, year) => ipcRenderer.invoke('db:benali:devis:delete', devisNumber, year),
    clearAllDevis: () => ipcRenderer.invoke('db:benali:devis:clearAll'),

    // PDF Files
    savePdfPath: (devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:benali:pdf:savePath', devisNumber, year, filePath, createdBy),
    getPdfPath: (devisNumber, year) => ipcRenderer.invoke('db:benali:pdf:getPath', devisNumber, year),
    deletePdfPath: (devisNumber, year) => ipcRenderer.invoke('db:benali:pdf:deletePath', devisNumber, year),

    // PDF Settings
    getPdfSettings: () => ipcRenderer.invoke('db:benali:pdfSettings:get'),
    savePdfSettings: (percentage, productNames) => ipcRenderer.invoke('db:benali:pdfSettings:save', percentage, productNames)
  },

  // Dynamic Company API (works with ANY company code - for new PDF companies)
  dbDynamic: {
    // Devis Numbers
    checkDevisExists: (companyCode, devisNumber, year) => ipcRenderer.invoke('db:dynamic:devis:exists', companyCode, devisNumber, year),
    addDevisNumber: (companyCode, devisNumber, year) => ipcRenderer.invoke('db:dynamic:devis:add', companyCode, devisNumber, year),
    getAllDevis: (companyCode) => ipcRenderer.invoke('db:dynamic:devis:getAll', companyCode),
    getLastDevisNumber: (companyCode, year) => ipcRenderer.invoke('db:dynamic:devis:getLast', companyCode, year),
    getMaxDevisNumber: (companyCode, year) => ipcRenderer.invoke('db:dynamic:devis:getMax', companyCode, year),
    deleteDevisNumber: (companyCode, devisNumber, year) => ipcRenderer.invoke('db:dynamic:devis:delete', companyCode, devisNumber, year),

    // PDF Files
    savePdfPath: (companyCode, devisNumber, year, filePath, createdBy) => ipcRenderer.invoke('db:dynamic:pdf:savePath', companyCode, devisNumber, year, filePath, createdBy),
    getPdfPath: (companyCode, devisNumber, year) => ipcRenderer.invoke('db:dynamic:pdf:getPath', companyCode, devisNumber, year),
    uploadPdf: (companyCode, pdfBlob, filename) => ipcRenderer.invoke('db:dynamic:pdf:upload', companyCode, pdfBlob, filename),

    // PDF Settings
    getPdfSettings: (companyCode) => ipcRenderer.invoke('db:dynamic:pdfSettings:get', companyCode),
    savePdfSettings: (companyCode, percentage, productNames) => ipcRenderer.invoke('db:dynamic:pdfSettings:save', companyCode, percentage, productNames),

    // Devis Data (full devis/facture data with products)
    getDevisData: (companyCode, year) => ipcRenderer.invoke('db:dynamic:devisData:getAll', companyCode, year),
    getDevisDataByNumber: (companyCode, number, year) => ipcRenderer.invoke('db:dynamic:devisData:getByNumber', companyCode, number, year),
    saveDevisData: (companyCode, data) => ipcRenderer.invoke('db:dynamic:devisData:save', companyCode, data),
    deleteDevisData: (companyCode, id) => ipcRenderer.invoke('db:dynamic:devisData:delete', companyCode, id)
  },

  // PDF Companies (Online company management)
  pdfCompanies: {
    getAll: () => ipcRenderer.invoke('db:pdfCompanies:getAll'),
    get: (code) => ipcRenderer.invoke('db:pdfCompanies:get', code),
    create: (companyData) => ipcRenderer.invoke('db:pdfCompanies:create', companyData),
    update: (code, companyData) => ipcRenderer.invoke('db:pdfCompanies:update', code, companyData),
    delete: (code) => ipcRenderer.invoke('db:pdfCompanies:delete', code)
  },

  // Automatic server backup (database + PDFs + attachments -> Telegram)
  backup: {
    status: () => ipcRenderer.invoke('backup:status'),
    run: () => ipcRenderer.invoke('backup:run'),
    importPick: () => ipcRenderer.invoke('backup:import:pick'),
    importRun: (paths, password) => ipcRenderer.invoke('backup:import:run', paths, password),
    telegramList: () => ipcRenderer.invoke('backup:telegram:list'),
    importTelegram: (password, backupId) => ipcRenderer.invoke('backup:import:telegram', password, backupId),
    onImportProgress: (callback) => {
      const listener = (event, progress) => callback(progress);
      ipcRenderer.on('backup:import:progress', listener);
      return () => ipcRenderer.removeListener('backup:import:progress', listener);
    }
  },

  // Company PDF Text (Header/Footer editor)
  pdfText: {
    get: (companyCode) => ipcRenderer.invoke('pdfText:get', companyCode),
    save: (companyCode, data) => ipcRenderer.invoke('pdfText:save', companyCode, data)
  },

  // PDF Files API
  pdf: {
    savePdf: (pdfData, company, devisNumber, createdBy) => ipcRenderer.invoke('pdf:savePdf', pdfData, company, devisNumber, createdBy),
    getPdfFiles: (company, createdBy) => ipcRenderer.invoke('pdf:getPdfFiles', company, createdBy),
    openPdf: (filePath) => ipcRenderer.invoke('pdf:openPdf', filePath),
    deletePdf: (filePath) => ipcRenderer.invoke('pdf:deletePdf', filePath),
    exportAll: (company, userCompany) => ipcRenderer.invoke('pdf:exportAll', company, userCompany),
    importAll: (company) => ipcRenderer.invoke('pdf:importAll', company)
  },

  // Attachments Storage API
  attachments: {
    save: (params) => ipcRenderer.invoke('attachment:save', params),
    open: (filePath) => ipcRenderer.invoke('attachment:open', filePath),
    openUrl: (url) => ipcRenderer.invoke('attachment:openUrl', url),
    delete: (filePath) => ipcRenderer.invoke('attachment:delete', filePath),
    migrate: (company) => ipcRenderer.invoke('attachment:migrate', company),
    uploadToServer: (params) => ipcRenderer.invoke('attachment:uploadToServer', params),
    migrateToServer: (params) => ipcRenderer.invoke('attachment:migrateToServer', params)
  },

  // Asset loading
  getAssetPath: (assetPath) => ipcRenderer.invoke('get-asset-path', assetPath),

  // Get app version
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // Auto-updater API
  updater: {
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    setLanguage: (language) => ipcRenderer.invoke('set-update-language', language),
    downloadUpdate: () => ipcRenderer.invoke('download-update'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    onUpdateAvailable: (callback) => ipcRenderer.on('update-available', (event, info) => callback(info)),
    onDownloadProgress: (callback) => ipcRenderer.on('download-progress', (event, percent) => callback(percent)),
    onUpdateDownloaded: (callback) => ipcRenderer.on('update-downloaded', (event, info) => callback(info))
  },

  // Schema Import
  schema: {
    import: (filePath) => ipcRenderer.invoke('schema:import', filePath)
  },

  // Excel Export
  excel: {
    exportInvoices: (invoices, companyCode) => ipcRenderer.invoke('excel:exportInvoices', invoices, companyCode)
  },

  // Add your API methods here
  send: (channel, data) => {
    // Whitelist channels
    let validChannels = ['toMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  receive: (channel, func) => {
    let validChannels = ['fromMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => func(...args));
    }
  }
});
