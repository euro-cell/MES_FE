import { Route, Routes } from 'react-router-dom';
import NewIQCProjectList from './NewIQCProjectList';
import NewIQCPage from './NewIQCPage';

export default function NewIQCIndex() {
  return (
    <Routes>
      <Route path='' element={<NewIQCProjectList />} />
      <Route path=':projectId' element={<NewIQCPage />} />
    </Routes>
  );
}
