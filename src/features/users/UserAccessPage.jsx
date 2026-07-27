const ROLES = [
  {
    name: 'System Admin',
    description: 'Full administrative access within one school.',
    access: { Dashboard: true, Setup: true, 'Users & User Access': true, Billing: true },
  },
  {
    name: 'Administrator',
    description: 'Elevated non-teaching staff access within one school.',
    access: { Dashboard: true, Setup: false, 'Users & User Access': false, Billing: false },
  },
  {
    name: 'Headmaster',
    description: 'Read/approve access within one school.',
    access: { Dashboard: true, Setup: false, 'Users & User Access': false, Billing: false },
  },
  {
    name: 'Teacher',
    description: 'Manages an assigned class or subject: attendance, roster, scores.',
    access: { Dashboard: true, Setup: false, 'Users & User Access': false, Billing: false },
  },
  {
    name: 'Accountant',
    description: 'Manages billing within one school.',
    access: { Dashboard: true, Setup: false, 'Users & User Access': false, Billing: true },
  },
];

const MODULES = ['Dashboard', 'Setup', 'Users & User Access', 'Billing'];

export function UserAccessPage() {
  return (
    <div>
      <h2>User Access</h2>
      <p className="cell-muted">
        This is a reference of what each role can access today. Only System Admin can manage Setup,
        Users, and Billing right now — access for other roles will expand as Attendance, Assessment,
        and Staff modules are built out.
      </p>

      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Role</th>
            {MODULES.map((mod) => (
              <th key={mod}>{mod}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROLES.map((role, index) => (
            <tr key={role.name}>
              <td className="cell-muted">{index + 1}</td>
              <td>
                <strong>{role.name}</strong>
                <br />
                <span className="cell-muted">{role.description}</span>
              </td>
              {MODULES.map((mod) => (
                <td key={mod}>{role.access[mod] ? '✓' : '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
