export interface ProjectPreview {
  id: string;
  name: string;
  completedTasks: number;
  totalTasks: number;
  tone: "accent" | "orange" | "yellow";
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
  dueDate: string | null;
}

export interface ProjectDraft {
  name: string;
  description: string;
  color: string;
  dueDate: string | null;
}
