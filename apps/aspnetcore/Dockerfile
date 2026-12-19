FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY AspNetCoreApi.csproj ./
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app --no-restore -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
# L'image écoute 8080 par défaut ; ici le port vient de PORT.
ENV ASPNETCORE_HTTP_PORTS=
USER $APP_UID
EXPOSE 5001
ENTRYPOINT ["dotnet", "AspNetCoreApi.dll"]
