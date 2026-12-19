-- Une base par framework pour isoler les migrations.
IF DB_ID('bench_aspnetcore') IS NULL CREATE DATABASE bench_aspnetcore;
GO
IF DB_ID('bench_abp') IS NULL CREATE DATABASE bench_abp;
GO
IF DB_ID('bench_nestjs') IS NULL CREATE DATABASE bench_nestjs;
GO
IF DB_ID('bench_adonisjs') IS NULL CREATE DATABASE bench_adonisjs;
GO
IF DB_ID('bench_django') IS NULL CREATE DATABASE bench_django;
GO
IF DB_ID('bench_rails') IS NULL CREATE DATABASE bench_rails;
GO
IF DB_ID('bench_adonisjs_test') IS NULL CREATE DATABASE bench_adonisjs_test;
GO
IF DB_ID('bench_laravel') IS NULL CREATE DATABASE bench_laravel;
GO
IF DB_ID('bench_laravel_test') IS NULL CREATE DATABASE bench_laravel_test;
GO
IF DB_ID('bench_rails_test') IS NULL CREATE DATABASE bench_rails_test;
GO
