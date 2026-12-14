module.exports = {
  apps: [
    {
      name: "galagate",
      cwd: __dirname,
      script: "pnpm",
      args: "deploy:start",
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "768M",
      time: true,
    },
  ],
};
