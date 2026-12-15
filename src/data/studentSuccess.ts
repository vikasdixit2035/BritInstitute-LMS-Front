export interface StudentSuccess {
  name: string;
  role: string;
  company: string;
  course: string;
  photo?: string;
}

export const studentSuccessStories: StudentSuccess[] = [
  {
    name: 'Maurice',
    role: 'Senior Data Analyst',
    company: 'Andela',
    course: 'Data Analytics with Gen AI',
    photo: '/student-success/mauris.webp',
  },
];