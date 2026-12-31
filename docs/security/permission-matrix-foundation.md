# Foundation Permission Matrix

Status: **Initial policy draft — owner review required**

The handbook defines three system roles and broad responsibilities. This matrix records only explicit baseline permissions; it does not infer fine-grained permissions where the handbook says “according to policy”.

| Capability | CEO | ADMIN | MEMBER |
|---|---|---|---|
| Sign-in method | Email + password | Email + password | Username + issued temporary password |
| Self-registration | Not defined / do not assume | Not defined / do not assume | Prohibited |
| Create employee accounts | Yes, subject to organization policy | Yes, subject to organization policy | No |
| Access assigned tasks | According to organization scope | According to organization scope | Yes, own assigned tasks |
| Update task status | Policy-defined | Policy-defined | Yes, own assigned tasks, allowed transitions only |
| Submit task evidence | Policy-defined | Policy-defined | Yes, own assigned tasks |
| Report blockers | Policy-defined | Policy-defined | Yes, own assigned tasks |
| Change organization structure | Approves structure | Manages structure draft | No |
| Approve structure | Yes | No, unless explicit policy allows | No |
| Create/manage meetings and minutes | According to policy | Yes, according to policy | No baseline permission |
| Approve task distribution | Yes | No, if CEO approval required | No |
| Manage members | Yes, according to policy | Yes, according to policy | No |

## Mandatory enforcement rules

- NestJS is the authorization authority.
- Resolve role and active membership from the database for the authenticated user and selected organization.
- Never trust client-supplied role or organization scope.
- Deny by default.
- A MEMBER cannot administer organization members or change organization structure.
- A valid Supabase token does not bypass membership status.
- Every resource read/write is scoped to the active organization and checked against resource-level policy.

## Decisions still required

- Permission names and exact role-to-permission mapping.
- Whether Admin can invite/create other Admins.
- Whether CEO approval can be delegated.
- Which operations require approval vs direct execution.
- Whether Admin can edit employee profile fields after creation.
- Whether multiple CEO users can exist per organization.
- Whether Member can view any shared organization data beyond own assignments.
