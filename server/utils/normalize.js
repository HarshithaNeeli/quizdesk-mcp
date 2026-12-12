// Lowercase, trim, and collapse repeated spaces
export function normalizeName(name = "") {
    return String(name).trim().toLowerCase().replace(/\s+/g, " ");
  }
  
  // One key per student: name + roll number
  export function makeStudentKey(name, rollNo = "") {
    return `${normalizeName(name)}|${String(rollNo).trim().toLowerCase()}`;
  }