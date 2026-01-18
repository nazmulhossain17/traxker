export const sanitizeFolderName = (str: string): string => {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
};

export const createUserFolderName = (name: string, employeeId: string, department: string): string => {
  const sanitizedName = sanitizeFolderName(name);
  const sanitizedEmployeeId = sanitizeFolderName(employeeId);
  const sanitizedDepartment = sanitizeFolderName(department);
  return `${sanitizedName}_${sanitizedEmployeeId}_${sanitizedDepartment}`;
};
