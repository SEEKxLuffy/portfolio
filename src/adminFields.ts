export interface AdminField {
  key: string;
  label: string;
  type?: "textarea" | "date" | "number" | "email" | "url" | "select";
  required?: boolean;
  choices?: string[];
}

export const collectionFields = {
  skills: [
    { key: "name", label: "Skill", required: true }, { key: "category", label: "Category" },
    { key: "level", label: "Proficiency note" }, { key: "display_order", label: "Display order", type: "number" },
  ],
  education: [
    { key: "degree", label: "Qualification", required: true }, { key: "institution", label: "Institution", required: true },
    { key: "start_year", label: "Start year" }, { key: "end_year", label: "End year" }, { key: "description", label: "Description", type: "textarea" },
  ],
  experience: [
    { key: "job_title", label: "Position", required: true }, { key: "company", label: "Company", required: true },
    { key: "employment_type", label: "Employment type" }, { key: "location", label: "Location" },
    { key: "start_date", label: "Start date", type: "date" }, { key: "end_date", label: "End date (leave blank for a current role)", type: "date" },
    { key: "description", label: "Responsibilities and contributions", type: "textarea" },
    { key: "technologies", label: "Technologies (comma separated)" }, { key: "achievements", label: "Verified achievements", type: "textarea" },
  ],
  interests: [
    { key: "name", label: "Interest", required: true }, { key: "description", label: "Description", type: "textarea" },
  ],
  certifications: [
    { key: "name", label: "Credential", required: true }, { key: "issuer", label: "Issuing organization", required: true },
    { key: "issue_date", label: "Issue date", type: "date" }, { key: "credential_url", label: "Credential URL", type: "url" },
    { key: "description", label: "Description", type: "textarea" }, { key: "display_order", label: "Display order", type: "number" },
  ],
} satisfies Record<string, AdminField[]>;
