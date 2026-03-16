const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  entry: './src/index.js',
  output: {
    // Looker Studio convention: the JS file is named index.js
    filename: 'index.js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: 'babel-loader',
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  resolve: {
    extensions: ['.js', '.jsx'],
  },
  plugins: [
    // Copy config.json to dist so it can be uploaded to GCS alongside index.js
    new CopyPlugin({
      patterns: [{ from: 'src/config.json', to: 'config.json' }],
    }),
  ],
  // dscc is injected as a global by Looker Studio; treat it as external so
  // our window.dscc stub works in the dev preview too.
  externals: { '@google/dscc': 'dscc' },
  devServer: {
    static: path.resolve(__dirname, 'public'),
    port: 8080,
    headers: {
      // Required so Looker Studio (on a different origin) can load this file
      'Access-Control-Allow-Origin': '*',
    },
  },
};
