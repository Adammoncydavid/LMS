const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  // Auth
  auth: {
    login: (username, password) => ipcRenderer.invoke('auth:login', username, password),
    changePassword: (userId, currentPw, newPw) => ipcRenderer.invoke('auth:changePassword', userId, currentPw, newPw),
    getUsers: () => ipcRenderer.invoke('auth:getUsers'),
    createUser: (data) => ipcRenderer.invoke('auth:createUser', data),
    updateUser: (id, data) => ipcRenderer.invoke('auth:updateUser', id, data),
    deleteUser: (id) => ipcRenderer.invoke('auth:deleteUser', id),
    getRoles: () => ipcRenderer.invoke('auth:getRoles'),
    updateRolePermissions: (roleId, perms) => ipcRenderer.invoke('auth:updateRolePermissions', roleId, perms),
  },

  // Books
  books: {
    getAll: (params) => ipcRenderer.invoke('books:getAll', params),
    getById: (id) => ipcRenderer.invoke('books:getById', id),
    create: (data) => ipcRenderer.invoke('books:create', data),
    update: (id, data) => ipcRenderer.invoke('books:update', id, data),
    delete: (id) => ipcRenderer.invoke('books:delete', id),
    addCopy: (bookId) => ipcRenderer.invoke('books:addCopy', bookId),
    updateCopyStatus: (copyId, status, notes) => ipcRenderer.invoke('books:updateCopyStatus', copyId, status, notes),
    getCopyByBarcode: (barcode) => ipcRenderer.invoke('books:getCopyByBarcode', barcode),
    getCategories: () => ipcRenderer.invoke('books:getCategories'),
    getPublishers: () => ipcRenderer.invoke('books:getPublishers'),
    getAuthors: () => ipcRenderer.invoke('books:getAuthors'),
    getShelfLocations: () => ipcRenderer.invoke('books:getShelfLocations'),
    getLanguages: () => ipcRenderer.invoke('books:getLanguages'),
    rebuildFts: () => ipcRenderer.invoke('books:rebuildFts'),
  },

  // Members
  members: {
    getAll: (params) => ipcRenderer.invoke('members:getAll', params),
    getById: (id) => ipcRenderer.invoke('members:getById', id),
    getByMemberId: (memberId) => ipcRenderer.invoke('members:getByMemberId', memberId),
    create: (data) => ipcRenderer.invoke('members:create', data),
    update: (id, data) => ipcRenderer.invoke('members:update', id, data),
    delete: (id) => ipcRenderer.invoke('members:delete', id),
    getMembershipTypes: () => ipcRenderer.invoke('members:getMembershipTypes'),
    rebuildFts: () => ipcRenderer.invoke('members:rebuildFts'),
  },

  // Circulation
  circulation: {
    issue: (barcode, memberId, issuedBy, dueDate) => ipcRenderer.invoke('circulation:issue', barcode, memberId, issuedBy, dueDate),
    return: (barcode, returnedBy) => ipcRenderer.invoke('circulation:return', barcode, returnedBy),
    renew: (transactionId, renewedBy) => ipcRenderer.invoke('circulation:renew', transactionId, renewedBy),
    getActiveLoans: (params) => ipcRenderer.invoke('circulation:getActiveLoans', params),
    getOverdue: () => ipcRenderer.invoke('circulation:getOverdue'),
    getHistory: (params) => ipcRenderer.invoke('circulation:getHistory', params),
  },

  // Search
  search: {
    universal: (query, options) => ipcRenderer.invoke('search:universal', query, options),
  },

  // Reservations
  reservations: {
    create: (bookId, memberId) => ipcRenderer.invoke('reservations:create', bookId, memberId),
    cancel: (id) => ipcRenderer.invoke('reservations:cancel', id),
    getByBook: (bookId) => ipcRenderer.invoke('reservations:getByBook', bookId),
    getAll: (params) => ipcRenderer.invoke('reservations:getAll', params),
  },

  // Fines
  fines: {
    getAll: (params) => ipcRenderer.invoke('fines:getAll', params),
    pay: (fineId, amount) => ipcRenderer.invoke('fines:pay', fineId, amount),
    waive: (fineId, reason) => ipcRenderer.invoke('fines:waive', fineId, reason),
    createManual: (memberId, type, amount, notes) => ipcRenderer.invoke('fines:createManual', memberId, type, amount, notes),
    getSummary: () => ipcRenderer.invoke('fines:getSummary'),
    getRules: () => ipcRenderer.invoke('fines:getRules'),
    updateRule: (id, data) => ipcRenderer.invoke('fines:updateRule', id, data),
  },

  // Reports
  reports: {
    dashboard: () => ipcRenderer.invoke('reports:dashboard'),
    circulationTrend: (days) => ipcRenderer.invoke('reports:circulationTrend', days),
    categoryDistribution: () => ipcRenderer.invoke('reports:categoryDistribution'),
    mostBorrowed: (limit) => ipcRenderer.invoke('reports:mostBorrowed', limit),
    leastBorrowed: (limit) => ipcRenderer.invoke('reports:leastBorrowed', limit),
    activeMembers: (limit) => ipcRenderer.invoke('reports:activeMembers', limit),
    membershipExpiry: (days) => ipcRenderer.invoke('reports:membershipExpiry', days),
    inventory: () => ipcRenderer.invoke('reports:inventory'),
    circulation: (from, to) => ipcRenderer.invoke('reports:circulation', from, to),
    fineCollection: (from, to) => ipcRenderer.invoke('reports:fineCollection', from, to),
    recentActivity: (limit) => ipcRenderer.invoke('reports:recentActivity', limit),
  },

  // Backup
  backup: {
    create: (customPath) => ipcRenderer.invoke('backup:create', customPath),
    restore: (path) => ipcRenderer.invoke('backup:restore', path),
    list: (customPath) => ipcRenderer.invoke('backup:list', customPath),
    delete: (path) => ipcRenderer.invoke('backup:delete', path),
    verify: (path) => ipcRenderer.invoke('backup:verify', path),
    dbInfo: () => ipcRenderer.invoke('backup:dbInfo'),
    selectFile: () => ipcRenderer.invoke('backup:selectFile'),
    selectDir: () => ipcRenderer.invoke('backup:selectDir'),
  },

  // Inventory
  inventory: {
    createSession: (name) => ipcRenderer.invoke('inventory:createSession', name),
    scan: (sessionId, barcode, status) => ipcRenderer.invoke('inventory:scan', sessionId, barcode, status),
    complete: (sessionId) => ipcRenderer.invoke('inventory:complete', sessionId),
    getSessions: () => ipcRenderer.invoke('inventory:getSessions'),
    getSession: (id) => ipcRenderer.invoke('inventory:getSession', id),
    getDiscrepancy: (id) => ipcRenderer.invoke('inventory:getDiscrepancy', id),
  },

  // Settings
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
    setMultiple: (settings) => ipcRenderer.invoke('settings:setMultiple', settings),
    getNotifications: (params) => ipcRenderer.invoke('settings:getNotifications', params),
    markRead: (id) => ipcRenderer.invoke('settings:markRead', id),
    markAllRead: () => ipcRenderer.invoke('settings:markAllRead'),
    getUnreadCount: () => ipcRenderer.invoke('settings:getUnreadCount'),
    generateNotifications: () => ipcRenderer.invoke('settings:generateNotifications'),
    getShortcuts: () => ipcRenderer.invoke('settings:getShortcuts'),
    saveShortcuts: (shortcuts) => ipcRenderer.invoke('settings:saveShortcuts', shortcuts),
  },

  // System
  system: {
    openExternal: (url) => ipcRenderer.invoke('system:openExternal', url),
    openPath: (path) => ipcRenderer.invoke('system:openPath', path),
  }
})
