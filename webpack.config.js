const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const webpack = require('webpack');
const HotReloadPlugin = require('./scripts/HotReloadPlugin');

module.exports = (env, argv) => {
  const isDev = argv.mode === 'development';

  return {
    entry: {
      popup: './src/popup/index.tsx',
      sidepanel: './src/sidepanel/index.tsx',
      ses: './src/ses/index.ts',
      sandbox: './src/sandbox/index.ts',
      offscreen: './src/offscreen/index.ts',
      background: './src/background/index.ts',
      content: './src/content/index.ts',
      inpage: './src/inpage/index.ts',
    },
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: '[name].js',
      clean: isDev ? false : true, // dev 模式不 clean，避免删掉 hot-reload.json
    },
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx'],
      alias: {
        '@background': path.resolve(__dirname, 'src/background'),
        '@popup': path.resolve(__dirname, 'src/popup'),
        '@shared': path.resolve(__dirname, 'src/shared'),
        '@content': path.resolve(__dirname, 'src/content'),
      },
      fallback: {
        stream: require.resolve('stream-browserify'),
        buffer: require.resolve('buffer/'),
        process: require.resolve('process/browser'),
      },
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: 'ts-loader',
          exclude: /node_modules/,
        },
        {
          test: /\.css$/,
          use: [
            isDev ? 'style-loader' : MiniCssExtractPlugin.loader,
            'css-loader',
            'postcss-loader',
          ],
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: './public/popup.html',
        filename: 'popup.html',
        chunks: ['popup'],
      }),
      new HtmlWebpackPlugin({
        template: './public/sidepanel.html',
        filename: 'sidepanel.html',
        chunks: ['sidepanel'],
      }),
      new HtmlWebpackPlugin({
        template: './public/ses.html',
        filename: 'ses.html',
        chunks: ['ses'],
      }),
      new HtmlWebpackPlugin({
        template: './public/sandbox.html',
        filename: 'sandbox.html',
        chunks: ['sandbox'],
      }),
      new HtmlWebpackPlugin({
        template: './public/offscreen.html',
        filename: 'offscreen.html',
        chunks: ['offscreen'],
      }),
      new CopyWebpackPlugin({
        patterns: [
          { from: 'public/manifest.json', to: 'manifest.json' },
          { from: 'public/ses-init.js', to: 'ses-init.js' },
          { from: 'node_modules/ses/dist/ses.umd.min.js', to: 'vendor/ses.umd.min.js' },
          { from: 'public/icons', to: 'icons', noErrorOnMissing: true },
        ],
      }),
      new MiniCssExtractPlugin({ filename: '[name].css' }),
      new webpack.DefinePlugin({
        __DEV__: JSON.stringify(isDev),
      }),
      new webpack.ProvidePlugin({
        Buffer: ['buffer', 'Buffer'],
        process: 'process/browser',
      }),
      ...(isDev ? [new HotReloadPlugin()] : []),
    ],
    devtool: isDev ? 'cheap-module-source-map' : false,
    optimization: {
      splitChunks: false,
    },
    performance: {
      hints: false,
    },
    watch: isDev,
    watchOptions: isDev
      ? {
          ignored: /node_modules/,
          aggregateTimeout: 300, // 文件变化后 300ms 再触发，防抖
        }
      : undefined,
    stats: isDev
      ? {
          preset: 'minimal',
          timings: true,
          builtAt: false,
          hash: false,
        }
      : undefined,
  };
};
