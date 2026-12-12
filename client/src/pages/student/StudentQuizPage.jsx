import { useParams } from 'react-router-dom';

export default function StudentQuizPage() {
  const { slug } = useParams();

  return (
    <main className="page">
      <div className="card">
        <h1>Student quiz page</h1>
        <p>Quiz slug: {slug}</p>
      </div>
    </main>
  );
}
