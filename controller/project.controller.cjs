const createProject = async (req, res) => {
  res.status(201).json({ message: 'Project created successfully' });
};

const updateProject = async (req, res) => {
  res.status(200).json({ message: 'Project updated successfully' });
};

module.exports = { createProject, updateProject };
