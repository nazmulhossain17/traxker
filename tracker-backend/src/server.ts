
import app from './app';
import config from './config';


const PORT = 4000

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
