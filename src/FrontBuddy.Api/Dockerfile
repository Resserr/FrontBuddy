FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080

ENV ASPNETCORE_URLS=http://+:8080

USER app
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG configuration=Release
WORKDIR /src
COPY ["src/FrontBuddy.Api/FrontBuddy.Api.csproj", "src/FrontBuddy.Api/"]
COPY ["src/FrontBuddy.Application/FrontBuddy.Application.csproj", "src/FrontBuddy.Application/"]
COPY ["src/FrontBuddy.Domain/FrontBuddy.Domain.csproj", "src/FrontBuddy.Domain/"]
COPY ["src/FrontBuddy.Infrastructure/FrontBuddy.Infrastructure.csproj", "src/FrontBuddy.Infrastructure/"]
RUN dotnet restore "src/FrontBuddy.Api/FrontBuddy.Api.csproj"
COPY . .
WORKDIR "/src/src/FrontBuddy.Api"
RUN dotnet build "FrontBuddy.Api.csproj" -c $configuration -o /app/build

FROM build AS publish
ARG configuration=Release
RUN dotnet publish "FrontBuddy.Api.csproj" -c $configuration -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "FrontBuddy.Api.dll"]
