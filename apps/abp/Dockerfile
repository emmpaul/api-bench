FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY NuGet.Config common.props ./
COPY AbpApi/AbpApi.csproj AbpApi/
RUN dotnet restore AbpApi/AbpApi.csproj
COPY AbpApi AbpApi
RUN dotnet publish AbpApi/AbpApi.csproj -c Release -o /app --no-restore -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
ENV ASPNETCORE_HTTP_PORTS=
USER $APP_UID
EXPOSE 5002
ENTRYPOINT ["dotnet", "AbpApi.dll"]
