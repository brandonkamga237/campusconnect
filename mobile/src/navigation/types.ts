export type AuthStackParams = {
  Login: undefined;
  Register: undefined;
  VerifyEmail: { email?: string } | undefined;
  ForgotPassword: undefined;
  ResetPassword: { email?: string } | undefined;
};

export type CatalogKind = 'faculties' | 'departments' | 'fields';

export type StudiesStackParams = {
  /** Liste, éventuellement limitée à un parent : c'est ainsi qu'on descend faculté → département → filière. */
  Catalog: { kind: CatalogKind; parentId?: string; parentName?: string } | undefined;
  Field: { id: string };
  Cycles: undefined;
};

export type TabParams = {
  Home: undefined;
  Studies: { screen: 'Catalog' | 'Cycles'; params?: StudiesStackParams['Catalog']; initial?: boolean } | undefined;
  Users: undefined;
  Account: undefined;
};
