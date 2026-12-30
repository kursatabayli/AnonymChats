FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 17842
ENV ASPNETCORE_HTTP_PORTS=17842

FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["src/AnonymChats.Api/AnonymChats.Api.csproj", "src/AnonymChats.Api/"]
COPY ["src/AnonymChats.Shared/AnonymChats.Shared.csproj", "src/AnonymChats.Shared/"]
RUN dotnet restore "src/AnonymChats.Api/AnonymChats.Api.csproj"
COPY ["src/AnonymChats.Api/", "src/AnonymChats.Api/"]
COPY ["src/AnonymChats.Shared/", "src/AnonymChats.Shared/"]
WORKDIR "/src/src/AnonymChats.Api"
RUN dotnet build "./AnonymChats.Api.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./AnonymChats.Api.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "AnonymChats.Api.dll"]
