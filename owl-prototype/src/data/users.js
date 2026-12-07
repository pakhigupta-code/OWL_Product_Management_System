// Demo users. Login = pick one, no password check.
// Four roles (OWL POC - User Roles & Workflows): scm, ec, sp, admin.
// "Approver" is not a role: it is a flag on certain SCM users (FR-UM-004).
export const ROLES = ['scm', 'ec', 'sp', 'admin']

export const USERS = [
  { id: 'u1', name: 'Taro Yamada',  nameJa: '山田 太郎', role: 'admin', approver: false, dept: 'System' },
  { id: 'u2', name: 'Hanako Sato',  nameJa: '佐藤 花子', role: 'scm',   approver: false, dept: 'SCM' },
  { id: 'u3', name: 'Kenji Tanaka', nameJa: '田中 健二', role: 'scm',   approver: true,  dept: 'SCM' },
  { id: 'u4', name: 'Yui Suzuki',   nameJa: '鈴木 結衣', role: 'ec',    approver: false, dept: 'EC' },
  { id: 'u5', name: 'Ren Kobayashi', nameJa: '小林 蓮',  role: 'sp',    approver: false, dept: 'SP' },
]

// Sidebar items per role. PoC Metrics is Admin only.
const BASE_MENUS = {
  scm:   ['products', 'import', 'add', 'mapping', 'approvals', 'export'],
  ec:    ['products', 'mapping', 'approvals', 'export'],          // approvals = history view only
  sp:    ['products', 'export'],
  admin: ['products', 'approvals', 'export', 'users', 'metrics', 'settings'],   // settings is shown at the bottom of the sidebar
}
export const menuFor = user => BASE_MENUS[user.role]

// Permissions matrix (from the roles document). Use can(user, 'upload') in screens.
const PERMS = {
  upload:          ['scm'],
  addProduct:      ['scm'],            // manual registration (Add Product)
  previewFix:      ['scm'],
  mapImages:       ['scm', 'ec'],
  register:        ['scm'],
  editAllFields:   ['scm', 'admin'],
  editEcFields:    ['ec'],
  deleteProduct:   ['scm', 'admin'],   // SCM: own drafts only (checked in the screen)
  setFlags:        ['ec', 'admin'],
  viewApprovalHistory: ['scm', 'ec', 'admin'],
  export:          ['scm', 'ec', 'sp', 'admin'],
  manageTemplates: ['ec', 'admin'],
  manageSystem:    ['admin'],          // users, field names, LLM model, settings, logs
}
// can(user, 'delete', product) also checks the per-product rule: SCM may only delete their own drafts/rejected items.
export const can = (user, action, p) => {
  if (!user) return false
  if (action === 'approve') return !!user.approver && user.role === 'scm'
  if (action === 'delete' && user.role === 'scm') return !!p && ['draft', 'rejected'].includes(p.status) && p.createdBy === user.id
  if (action === 'edit') return ['scm', 'ec', 'admin'].includes(user.role)
  if (action === 'submit') return user.role === 'scm' && (!p || (['draft', 'rejected'].includes(p.status) && p.createdBy === user.id))
  if (action === 'seeStatus') return ['scm', 'admin'].includes(user.role)
  return PERMS[action]?.includes(user.role) ?? false
}

// Which products a role may see in the list (SCM/Admin: all incl. drafts; EC: approved;
// SP: approved + public + EC-usable).
export const canSeeProduct = (user, p) =>
  user.role === 'scm' || user.role === 'admin' ||
  (p.status === 'approved' && (user.role === 'ec' || (p.flags.public && p.flags.ecUsable)))
