import { ipcMain, dialog, shell  } from 'electron'
import authService from '../services/auth'
import booksService from '../services/books'
import membersService from '../services/members'
import circulationService from '../services/circulation'
import searchService from '../services/search'
import reservationsService from '../services/reservations'
import finesService from '../services/fines'
import reportsService from '../services/reports'
import backupService from '../services/backup'
import inventoryService from '../services/inventory'
import settingsService from '../services/settings'

function registerAllHandlers() {
  // ========== AUTH ==========
  ipcMain.handle('auth:login', (_, username, password) => authService.login(username, password))
  ipcMain.handle('auth:changePassword', (_, userId, currentPw, newPw) => authService.changePassword(userId, currentPw, newPw))
  ipcMain.handle('auth:getUsers', () => authService.getUsers())
  ipcMain.handle('auth:createUser', (_, data) => authService.createUser(data))
  ipcMain.handle('auth:updateUser', (_, id, data) => authService.updateUser(id, data))
  ipcMain.handle('auth:deleteUser', (_, id) => authService.deleteUser(id))
  ipcMain.handle('auth:getRoles', () => authService.getRoles())
  ipcMain.handle('auth:updateRolePermissions', (_, roleId, perms) => authService.updateRolePermissions(roleId, perms))

  // ========== BOOKS ==========
  ipcMain.handle('books:getAll', (_, params) => booksService.getAll(params))
  ipcMain.handle('books:getById', (_, id) => booksService.getById(id))
  ipcMain.handle('books:create', (_, data) => booksService.create(data))
  ipcMain.handle('books:update', (_, id, data) => booksService.update(id, data))
  ipcMain.handle('books:delete', (_, id) => booksService.delete(id))
  ipcMain.handle('books:addCopy', (_, bookId) => booksService.addCopy(bookId))
  ipcMain.handle('books:updateCopyStatus', (_, copyId, status, notes) => booksService.updateCopyStatus(copyId, status, notes))
  ipcMain.handle('books:getCopyByBarcode', (_, barcode) => booksService.getCopyByBarcode(barcode))
  ipcMain.handle('books:getCategories', () => booksService.getCategories())
  ipcMain.handle('books:getPublishers', () => booksService.getPublishers())
  ipcMain.handle('books:getAuthors', () => booksService.getAuthors())
  ipcMain.handle('books:getShelfLocations', () => booksService.getShelfLocations())
  ipcMain.handle('books:getLanguages', () => booksService.getLanguages())
  ipcMain.handle('books:rebuildFts', () => booksService.rebuildFtsIndex())

  // ========== MEMBERS ==========
  ipcMain.handle('members:getAll', (_, params) => membersService.getAll(params))
  ipcMain.handle('members:getById', (_, id) => membersService.getById(id))
  ipcMain.handle('members:getByMemberId', (_, memberId) => membersService.getByMemberId(memberId))
  ipcMain.handle('members:create', (_, data) => membersService.create(data))
  ipcMain.handle('members:update', (_, id, data) => membersService.update(id, data))
  ipcMain.handle('members:delete', (_, id) => membersService.delete(id))
  ipcMain.handle('members:getMembershipTypes', () => membersService.getMembershipTypes())
  ipcMain.handle('members:rebuildFts', () => membersService.rebuildFtsIndex())

  // ========== CIRCULATION ==========
  ipcMain.handle('circulation:issue', (_, barcode, memberId, issuedBy, dueDate) => circulationService.issueBook(barcode, memberId, issuedBy, dueDate))
  ipcMain.handle('circulation:return', (_, barcode, returnedBy) => circulationService.returnBook(barcode, returnedBy))
  ipcMain.handle('circulation:renew', (_, transactionId, renewedBy) => circulationService.renewBook(transactionId, renewedBy))
  ipcMain.handle('circulation:getActiveLoans', (_, params) => circulationService.getActiveLoans(params))
  ipcMain.handle('circulation:getOverdue', () => circulationService.getOverdueBooks())
  ipcMain.handle('circulation:getHistory', (_, params) => circulationService.getTransactionHistory(params))

  // ========== SEARCH ==========
  ipcMain.handle('search:universal', (_, query, options) => searchService.universalSearch(query, options))

  // ========== RESERVATIONS ==========
  ipcMain.handle('reservations:create', (_, bookId, memberId) => reservationsService.create(bookId, memberId))
  ipcMain.handle('reservations:cancel', (_, id) => reservationsService.cancel(id))
  ipcMain.handle('reservations:getByBook', (_, bookId) => reservationsService.getByBook(bookId))
  ipcMain.handle('reservations:getAll', (_, params) => reservationsService.getAll(params))

  // ========== FINES ==========
  ipcMain.handle('fines:getAll', (_, params) => finesService.getAll(params))
  ipcMain.handle('fines:pay', (_, fineId, amount) => finesService.payFine(fineId, amount))
  ipcMain.handle('fines:waive', (_, fineId, reason) => finesService.waiveFine(fineId, reason))
  ipcMain.handle('fines:createManual', (_, memberId, type, amount, notes) => finesService.createManualFine(memberId, type, amount, notes))
  ipcMain.handle('fines:getSummary', () => finesService.getSummary())
  ipcMain.handle('fines:getRules', () => finesService.getFineRules())
  ipcMain.handle('fines:updateRule', (_, id, data) => finesService.updateFineRule(id, data))

  // ========== REPORTS ==========
  ipcMain.handle('reports:dashboard', () => reportsService.getDashboardStats())
  ipcMain.handle('reports:circulationTrend', (_, days) => reportsService.getCirculationTrend(days))
  ipcMain.handle('reports:categoryDistribution', () => reportsService.getCategoryDistribution())
  ipcMain.handle('reports:mostBorrowed', (_, limit) => reportsService.getMostBorrowedBooks(limit))
  ipcMain.handle('reports:leastBorrowed', (_, limit) => reportsService.getLeastBorrowedBooks(limit))
  ipcMain.handle('reports:activeMembers', (_, limit) => reportsService.getActiveMembers(limit))
  ipcMain.handle('reports:membershipExpiry', (_, days) => reportsService.getMembershipExpiryReport(days))
  ipcMain.handle('reports:inventory', () => reportsService.getInventoryReport())
  ipcMain.handle('reports:circulation', (_, from, to) => reportsService.getCirculationReport(from, to))
  ipcMain.handle('reports:fineCollection', (_, from, to) => reportsService.getFineCollectionReport(from, to))
  ipcMain.handle('reports:recentActivity', (_, limit) => reportsService.getRecentActivity(limit))

  // ========== BACKUP ==========
  ipcMain.handle('backup:create', (_, customPath) => backupService.createBackup(customPath))
  ipcMain.handle('backup:restore', (_, path) => backupService.restoreBackup(path))
  ipcMain.handle('backup:list', (_, customPath) => backupService.listBackups(customPath))
  ipcMain.handle('backup:delete', (_, path) => backupService.deleteBackup(path))
  ipcMain.handle('backup:verify', (_, path) => backupService.verifyBackup(path))
  ipcMain.handle('backup:dbInfo', () => backupService.getDatabaseInfo())
  ipcMain.handle('backup:selectFile', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Database Files', extensions: ['db'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })
  ipcMain.handle('backup:selectDir', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return result.canceled ? null : result.filePaths[0]
  })

  // ========== INVENTORY ==========
  ipcMain.handle('inventory:createSession', (_, name) => inventoryService.createSession(name))
  ipcMain.handle('inventory:scan', (_, sessionId, barcode, status) => inventoryService.scanItem(sessionId, barcode, status))
  ipcMain.handle('inventory:complete', (_, sessionId) => inventoryService.completeSession(sessionId))
  ipcMain.handle('inventory:getSessions', () => inventoryService.getSessions())
  ipcMain.handle('inventory:getSession', (_, id) => inventoryService.getSessionDetails(id))
  ipcMain.handle('inventory:getDiscrepancy', (_, id) => inventoryService.getDiscrepancyReport(id))

  // ========== SETTINGS ==========
  ipcMain.handle('settings:getAll', () => settingsService.getAll())
  ipcMain.handle('settings:get', (_, key) => settingsService.get(key))
  ipcMain.handle('settings:set', (_, key, value) => settingsService.set(key, value))
  ipcMain.handle('settings:setMultiple', (_, settings) => settingsService.setMultiple(settings))
  ipcMain.handle('settings:getNotifications', (_, params) => settingsService.getNotifications(params))
  ipcMain.handle('settings:markRead', (_, id) => settingsService.markNotificationRead(id))
  ipcMain.handle('settings:markAllRead', () => settingsService.markAllNotificationsRead())
  ipcMain.handle('settings:getUnreadCount', () => settingsService.getUnreadCount())
  ipcMain.handle('settings:generateNotifications', () => settingsService.generateNotifications())
  ipcMain.handle('settings:getShortcuts', () => settingsService.getKeyboardShortcuts())
  ipcMain.handle('settings:saveShortcuts', (_, shortcuts) => settingsService.saveKeyboardShortcuts(shortcuts))

  // ========== SYSTEM ==========
  ipcMain.handle('system:openExternal', (_, url) => shell.openExternal(url))
  ipcMain.handle('system:openPath', (_, path) => shell.openPath(path))

  console.log('[IPC] All handlers registered')
}

export { registerAllHandlers }
